<?php

namespace Tests\Feature;

use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class Judge0GradingTest extends TestCase
{
    use RefreshDatabase;

    private function seedTaskWithCases(): array
    {
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);
        $student = User::factory()->create(['role' => User::ROLE_STUDENT]);

        $python = JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);

        $task = Task::create([
            'teacher_id' => $teacher->id,
            'title' => 'Add Two Numbers',
            'slug' => 'add-two-numbers',
            'description' => 'Print a + b.',
            'difficulty' => 'easy',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => true,
        ]);

        $task->languages()->sync([$python->id => ['starter_code' => '']]);

        $sample = $task->testCases()->create([
            'stdin' => "2 3\n",
            'expected_output' => "5\n",
            'is_sample' => true,
            'points' => 40,
            'sort_order' => 1,
        ]);

        $hidden = $task->testCases()->create([
            'stdin' => "10 20\n",
            'expected_output' => "30\n",
            'is_sample' => false,
            'points' => 60,
            'sort_order' => 2,
        ]);

        return [$teacher, $student, $python, $task, $sample, $hidden];
    }

    public function test_submit_grades_all_cases_and_redacts_hidden_details_for_student(): void
    {
        [$teacher, $student, $python, $task] = $this->seedTaskWithCases();

        Http::fake([
            '*/submissions/batch?base64_encoded=true' => Http::response([
                ['token' => 'tok-sample'],
                ['token' => 'tok-hidden'],
            ], 201),
            '*/submissions/batch*' => Http::response([
                'submissions' => [
                    [
                        'token' => 'tok-sample',
                        'status' => ['id' => 3, 'description' => 'Accepted'],
                        'stdout' => base64_encode("5\n"),
                        'stderr' => null,
                        'compile_output' => null,
                        'time' => '0.021',
                        'memory' => 9200,
                    ],
                    [
                        'token' => 'tok-hidden',
                        'status' => ['id' => 4, 'description' => 'Wrong Answer'],
                        'stdout' => base64_encode("999\n"),
                        'stderr' => base64_encode('secret debug'),
                        'compile_output' => null,
                        'time' => '0.025',
                        'memory' => 9400,
                    ],
                ],
            ], 200),
        ]);

        $postRes = $this->actingAs($student)->postJson("/tasks/{$task->slug}/submit", [
            'judge_language_id' => $python->id,
            'source_code' => 'print(5)',
        ]);

        $postRes->assertStatus(202);
        $submissionId = $postRes->json('submission.id');

        // Student fetches submission: sample case visible, hidden case redacted
        $studentView = $this->actingAs($student)->getJson("/submissions/{$submissionId}");
        $studentView->assertOk()
            ->assertJsonPath('submission.status', 'graded')
            ->assertJsonPath('submission.verdict', 'Partial (1/2)')
            ->assertJsonPath('submission.score', 40)
            ->assertJsonPath('submission.max_score', 100)
            ->assertJsonPath('submission.passed_count', 1)
            ->assertJsonPath('submission.total_count', 2);

        $results = $studentView->json('submission.results');
        $this->assertTrue($results[0]['is_sample']);
        $this->assertSame("2 3\n", $results[0]['stdin']);
        $this->assertSame("5\n", $results[0]['stdout']);

        $this->assertFalse($results[1]['is_sample']);
        $this->assertFalse($results[1]['passed']);
        $this->assertSame('Wrong Answer', $results[1]['status_description']);
        $this->assertNull($results[1]['stdin']);
        $this->assertNull($results[1]['expected_output']);
        $this->assertNull($results[1]['stdout']);
        $this->assertNull($results[1]['stderr']);

        // Teacher fetches same submission: hidden case IS visible
        $teacherView = $this->actingAs($teacher)->getJson("/submissions/{$submissionId}");
        $teacherView->assertOk();
        $teacherResults = $teacherView->json('submission.results');
        $this->assertSame("10 20\n", $teacherResults[1]['stdin']);
        $this->assertSame("30\n", $teacherResults[1]['expected_output']);
        $this->assertSame("999\n", $teacherResults[1]['stdout']);
    }

    public function test_run_mode_only_evaluates_sample_test_cases(): void
    {
        [, $student, $python, $task] = $this->seedTaskWithCases();

        Http::fake([
            '*/submissions/batch?base64_encoded=true' => Http::response([
                ['token' => 'tok-sample-only'],
            ], 201),
            '*/submissions/batch*' => Http::response([
                'submissions' => [
                    [
                        'token' => 'tok-sample-only',
                        'status' => ['id' => 3, 'description' => 'Accepted'],
                        'stdout' => base64_encode("5\n"),
                        'stderr' => null,
                        'compile_output' => null,
                        'time' => '0.015',
                        'memory' => 8800,
                    ],
                ],
            ], 200),
        ]);

        $res = $this->actingAs($student)->postJson("/tasks/{$task->slug}/run", [
            'judge_language_id' => $python->id,
            'source_code' => 'a,b = map(int, input().split()); print(a+b)',
        ]);

        $res->assertStatus(202);
        $submission = Submission::findOrFail($res->json('submission.id'));

        $this->assertSame(Submission::MODE_RUN, $submission->mode);
        $this->assertSame(1, $submission->total_count);
        $this->assertSame('Accepted', $submission->verdict);
    }
}
