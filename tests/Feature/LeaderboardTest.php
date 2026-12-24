<?php

namespace Tests\Feature;

use App\Models\Classroom;
use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LeaderboardTest extends TestCase
{
    use RefreshDatabase;

    private function seedSetup(): array
    {
        $teacher = User::factory()->create(['name' => 'Prof Oak', 'role' => User::ROLE_TEACHER]);
        $alice = User::factory()->create(['name' => 'Alice', 'email' => 'alice@secret.test', 'role' => User::ROLE_STUDENT]);
        $bob = User::factory()->create(['name' => 'Bob', 'email' => 'bob@secret.test', 'role' => User::ROLE_STUDENT]);
        $charlie = User::factory()->create(['name' => 'Charlie', 'email' => 'charlie@secret.test', 'role' => User::ROLE_STUDENT]);

        $python = JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);

        $classroom = Classroom::create([
            'teacher_id' => $teacher->id,
            'name' => 'Algorithms 101',
            'join_code' => 'ALG101',
        ]);
        $classroom->students()->attach([$alice->id, $bob->id], ['joined_at' => now()]);

        $publicTask = Task::create([
            'teacher_id' => $teacher->id,
            'title' => 'Global Warmup',
            'slug' => 'global-warmup',
            'description' => 'Easy warmup.',
            'difficulty' => 'easy',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PUBLIC,
        ]);
        $publicTask->testCases()->create([
            'stdin' => "1\n",
            'expected_output' => "1\n",
            'is_sample' => true,
            'points' => 100,
            'sort_order' => 1,
        ]);

        $classTask = Task::create([
            'teacher_id' => $teacher->id,
            'classroom_id' => $classroom->id,
            'title' => 'Class DP Task',
            'slug' => 'class-dp-task',
            'description' => 'Class assignment.',
            'difficulty' => 'medium',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PUBLIC,
        ]);
        $classTask->testCases()->create([
            'stdin' => "2\n",
            'expected_output' => "4\n",
            'is_sample' => true,
            'points' => 150,
            'sort_order' => 1,
        ]);

        return compact('teacher', 'alice', 'bob', 'charlie', 'python', 'classroom', 'publicTask', 'classTask');
    }

    public function test_global_leaderboard_ranks_students_excludes_teachers_and_hides_emails(): void
    {
        $env = $this->seedSetup();
        $langId = $env['python']->id;

        // Teacher AC submission must NOT appear in student leaderboard
        Submission::create([
            'task_id' => $env['publicTask']->id,
            'user_id' => $env['teacher']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(1)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
            'submitted_at' => now(),
        ]);

        // Alice solves both tasks (2 solves, 250 pts)
        Submission::create([
            'task_id' => $env['publicTask']->id,
            'user_id' => $env['alice']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(1)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
            'submitted_at' => now()->subDays(2),
        ]);
        Submission::create([
            'task_id' => $env['classTask']->id,
            'user_id' => $env['alice']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(4)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 150,
            'max_score' => 150,
            'submitted_at' => now()->subDays(1),
        ]);

        // Bob solves 1 old task (45 days ago -> excluded in week/month filters)
        Submission::create([
            'task_id' => $env['publicTask']->id,
            'user_id' => $env['bob']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(1)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
            'submitted_at' => now()->subDays(45),
        ]);

        // Charlie only used run mode -> excluded from global leaderboard
        Submission::create([
            'task_id' => $env['publicTask']->id,
            'user_id' => $env['charlie']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_RUN,
            'source_code' => 'print(1)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
            'submitted_at' => now(),
        ]);

        // All time
        $this->actingAs($env['bob'])
            ->get('/leaderboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Leaderboard/Index')
                ->where('period', 'all')
                ->has('performers', 2)
                ->where('performers.0.name', 'Alice')
                ->where('performers.0.rank', 1)
                ->where('performers.0.tasks_solved', 2)
                ->where('performers.0.total_points', 250)
                ->missing('performers.0.email')
                ->where('performers.1.name', 'Bob')
                ->where('performers.1.rank', 2)
                ->where('my_standing.user_id', $env['bob']->id)
                ->where('my_standing.rank', 2)
            );

        // Last 7 days excludes Bob's 45-day-old submission
        $this->actingAs($env['alice'])
            ->get('/leaderboard?period=week')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Leaderboard/Index')
                ->where('period', 'week')
                ->has('performers', 1)
                ->where('performers.0.name', 'Alice')
            );
    }

    public function test_classroom_leaderboard_scopes_to_enrolled_students_and_class_tasks(): void
    {
        $env = $this->seedSetup();
        $langId = $env['python']->id;

        // Alice solves the class task
        Submission::create([
            'task_id' => $env['classTask']->id,
            'user_id' => $env['alice']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(4)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 150,
            'max_score' => 150,
            'submitted_at' => now(),
        ]);

        // Bob solves the global task (NOT in this class) -> should NOT count in class leaderboard
        Submission::create([
            'task_id' => $env['publicTask']->id,
            'user_id' => $env['bob']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(1)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
            'submitted_at' => now(),
        ]);

        // Charlie is NOT enrolled in the class -> forbidden
        $this->actingAs($env['charlie'])
            ->get("/classes/{$env['classroom']->id}")
            ->assertForbidden();

        // Student class view shows Alice #1 (150 pts), Bob unranked (0 pts)
        $this->actingAs($env['bob'])
            ->get("/classes/{$env['classroom']->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Student/Classes/Show')
                ->has('leaderboard.performers', 2)
                ->where('leaderboard.performers.0.name', 'Alice')
                ->where('leaderboard.performers.0.rank', 1)
                ->where('leaderboard.performers.0.total_points', 150)
                ->where('leaderboard.performers.1.name', 'Bob')
                ->where('leaderboard.performers.1.rank', null)
                ->where('leaderboard.performers.1.total_points', 0)
                ->where('leaderboard.summary.total_tasks', 1)
                ->where('leaderboard.summary.max_possible_points', 150)
                ->missing('leaderboard.performers.0.email')
            );

        // Teacher class view also receives the same class leaderboard
        $this->actingAs($env['teacher'])
            ->get("/teacher/classes/{$env['classroom']->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Teacher/Classes/Show')
                ->has('leaderboard.performers', 2)
                ->where('leaderboard.performers.0.name', 'Alice')
                ->where('leaderboard.performers.0.rank', 1)
            );
    }
}
