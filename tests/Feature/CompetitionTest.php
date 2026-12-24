<?php

namespace Tests\Feature;

use App\Models\Competition;
use App\Models\CompetitionTaskProgress;
use App\Models\JudgeLanguage;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CompetitionTest extends TestCase
{
    use RefreshDatabase;

    private function seedEnvironment(): array
    {
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);
        $studentA = User::factory()->create(['name' => 'Alice', 'role' => User::ROLE_STUDENT]);
        $studentB = User::factory()->create(['name' => 'Bob', 'role' => User::ROLE_STUDENT]);

        $python = JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);

        $task = Task::create([
            'teacher_id' => $teacher->id,
            'title' => 'Contest Problem A',
            'slug' => 'contest-problem-a',
            'description' => 'Print input doubled.',
            'difficulty' => 'easy',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => false, // Even draft tasks can be run inside a competition
        ]);
        $task->languages()->sync([$python->id => ['starter_code' => '']]);
        $task->testCases()->create([
            'stdin' => "5\n",
            'expected_output' => "10\n",
            'is_sample' => true,
            'points' => 100,
            'sort_order' => 1,
        ]);

        return [$teacher, $studentA, $studentB, $python, $task];
    }

    public function test_teacher_creates_competition_and_student_time_is_tracked_on_submit(): void
    {
        [$teacher, $studentA, $studentB, $python, $task] = $this->seedEnvironment();

        // Create live public competition starting 30 minutes ago
        $this->actingAs($teacher)->post('/teacher/competitions', [
            'title' => 'Live Sprint',
            'description' => 'Test contest',
            'visibility' => Competition::VISIBILITY_PUBLIC,
            'scoring_mode' => Competition::SCORING_ICPC,
            'penalty_minutes' => 20,
            'starts_at' => now()->subMinutes(30)->format('Y-m-d\TH:i'),
            'ends_at' => now()->addHours(2)->format('Y-m-d\TH:i'),
            'is_published' => true,
        ])->assertRedirect();

        $competition = Competition::where('slug', 'live-sprint')->firstOrFail();

        // Attach task as A
        $this->actingAs($teacher)->post("/teacher/competitions/{$competition->slug}/tasks", [
            'task_id' => $task->id,
        ])->assertRedirect();

        // Student A opens task -> stamps started_at
        $this->actingAs($studentA)
            ->get("/competitions/{$competition->slug}/tasks/{$task->slug}")
            ->assertOk();

        $progress = CompetitionTaskProgress::where([
            'competition_id' => $competition->id,
            'task_id' => $task->id,
            'user_id' => $studentA->id,
        ])->firstOrFail();

        // Backdate started_at by 12 minutes so we can verify task_elapsed_seconds clearly
        $progress->update(['started_at' => now()->subMinutes(12)]);

        // Mock Judge0: first submission is Wrong Answer, second & third are Accepted
        $batchPostCalls = 0;
        Http::fake([
            '*/submissions/batch?base64_encoded=true' => function () use (&$batchPostCalls) {
                $batchPostCalls++;
                $tok = match ($batchPostCalls) {
                    1 => 'wa-1',
                    2 => 'ac-1',
                    default => 'ac-2',
                };

                return Http::response([['token' => $tok]], 201);
            },
            '*/submissions/batch*' => function ($request) {
                $tokens = (string) ($request->data()['tokens'] ?? '');
                if ($tokens === 'wa-1') {
                    return Http::response([
                        'submissions' => [[
                            'token' => 'wa-1',
                            'status' => ['id' => 4, 'description' => 'Wrong Answer'],
                            'stdout' => base64_encode("9\n"),
                            'stderr' => null,
                            'compile_output' => null,
                            'time' => '0.01',
                            'memory' => 9000,
                        ]],
                    ], 200);
                }

                return Http::response([
                    'submissions' => [[
                        'token' => $tokens,
                        'status' => ['id' => 3, 'description' => 'Accepted'],
                        'stdout' => base64_encode("10\n"),
                        'stderr' => null,
                        'compile_output' => null,
                        'time' => '0.01',
                        'memory' => 9000,
                    ]],
                ], 200);
            },
        ]);

        // First submission: Wrong Answer
        $this->actingAs($studentA)->postJson("/competitions/{$competition->slug}/tasks/{$task->slug}/submit", [
            'judge_language_id' => $python->id,
            'source_code' => 'print(9)',
        ])->assertStatus(202);

        $progress->refresh();
        $this->assertFalse($progress->is_solved);
        $this->assertSame(1, $progress->attempts_count);
        $this->assertSame(1, $progress->wrong_attempts_count);

        // Second submission: Accepted
        $this->actingAs($studentA)->postJson("/competitions/{$competition->slug}/tasks/{$task->slug}/submit", [
            'judge_language_id' => $python->id,
            'source_code' => 'print(int(input()) * 2)',
        ])->assertStatus(202);

        $progress->refresh();
        $this->assertTrue($progress->is_solved);
        $this->assertSame(2, $progress->attempts_count);
        $this->assertSame(1, $progress->wrong_attempts_count);
        $this->assertSame(100, $progress->best_score);
        $this->assertNotNull($progress->completed_at);
        // Contest time ~30 mins, Task time ~12 mins
        $this->assertGreaterThanOrEqual(1700, $progress->time_taken_seconds);
        $this->assertGreaterThanOrEqual(700, $progress->task_elapsed_seconds);

        // Student B solves on first try (no wrong penalty -> ranks above Alice in ICPC mode)
        $this->actingAs($studentB)->postJson("/competitions/{$competition->slug}/tasks/{$task->slug}/submit", [
            'judge_language_id' => $python->id,
            'source_code' => 'print(int(input()) * 2)',
        ])->assertStatus(202);

        $lb = $this->actingAs($studentA)
            ->getJson("/competitions/{$competition->slug}/leaderboard")
            ->assertOk()
            ->json('leaderboard');

        $this->assertSame('Bob', $lb[0]['name']);
        $this->assertSame('Alice', $lb[1]['name']);
        // Alice has +20 min wrong penalty over Bob
        $this->assertGreaterThan($lb[0]['total_penalty_seconds'] + 1000, $lb[1]['total_penalty_seconds']);

        // Organizer CSV export works
        $this->actingAs($teacher)
            ->get("/teacher/competitions/{$competition->slug}/export")
            ->assertOk()
            ->assertHeader('content-type', 'text/csv; charset=utf-8');
    }

    public function test_upcoming_and_ended_competitions_enforce_hard_time_window(): void
    {
        [$teacher, $student, , $python, $task] = $this->seedEnvironment();

        $upcoming = Competition::create([
            'teacher_id' => $teacher->id,
            'title' => 'Future Contest',
            'slug' => 'future-contest',
            'visibility' => Competition::VISIBILITY_PUBLIC,
            'scoring_mode' => Competition::SCORING_POINTS,
            'starts_at' => now()->addHour(),
            'ends_at' => now()->addHours(3),
            'is_published' => true,
        ]);
        $upcoming->tasks()->attach($task->id, ['label' => 'A', 'sort_order' => 1]);

        $this->actingAs($student)
            ->get("/competitions/{$upcoming->slug}/tasks/{$task->slug}")
            ->assertRedirect("/competitions/{$upcoming->slug}");

        $this->actingAs($student)
            ->postJson("/competitions/{$upcoming->slug}/tasks/{$task->slug}/submit", [
                'judge_language_id' => $python->id,
                'source_code' => 'print(1)',
            ])
            ->assertStatus(422);

        $ended = Competition::create([
            'teacher_id' => $teacher->id,
            'title' => 'Past Contest',
            'slug' => 'past-contest',
            'visibility' => Competition::VISIBILITY_PUBLIC,
            'scoring_mode' => Competition::SCORING_POINTS,
            'starts_at' => now()->subHours(3),
            'ends_at' => now()->subHour(),
            'is_published' => true,
        ]);
        $ended->tasks()->attach($task->id, ['label' => 'A', 'sort_order' => 1]);

        $this->actingAs($student)
            ->postJson("/competitions/{$ended->slug}/tasks/{$task->slug}/submit", [
                'judge_language_id' => $python->id,
                'source_code' => 'print(1)',
            ])
            ->assertStatus(422);
    }

    public function test_private_competition_requires_join_code(): void
    {
        [$teacher, $student, , , $task] = $this->seedEnvironment();

        $privateComp = Competition::create([
            'teacher_id' => $teacher->id,
            'title' => 'Invitational',
            'slug' => 'invitational',
            'visibility' => Competition::VISIBILITY_PRIVATE,
            'join_code' => 'CMP-XYZ999',
            'scoring_mode' => Competition::SCORING_POINTS,
            'starts_at' => now()->subMinutes(10),
            'ends_at' => now()->addHour(),
            'is_published' => true,
        ]);
        $privateComp->tasks()->attach($task->id, ['label' => 'A', 'sort_order' => 1]);

        $this->actingAs($student)->get("/competitions/{$privateComp->slug}")->assertForbidden();

        $this->actingAs($student)
            ->post('/competitions/join', ['join_code' => 'cmp-xyz999'])
            ->assertRedirect("/competitions/{$privateComp->slug}");

        $this->actingAs($student)->get("/competitions/{$privateComp->slug}")->assertOk();
    }
}
