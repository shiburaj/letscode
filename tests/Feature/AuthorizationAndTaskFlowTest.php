<?php

namespace Tests\Feature;

use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthorizationAndTaskFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_students_cannot_access_teacher_routes(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_STUDENT]);

        $this->actingAs($student)->get('/teacher/tasks')->assertForbidden();
        $this->actingAs($student)->get('/teacher/tasks/create')->assertForbidden();
    }

    public function test_teacher_can_create_task_and_test_cases_with_crlf_normalized(): void
    {
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);
        $lang = JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);

        $createRes = $this->actingAs($teacher)->post('/teacher/tasks', [
            'title' => 'Hello Judge0',
            'description' => 'Read name and greet.',
            'difficulty' => 'easy',
            'time_limit_sec' => 2,
            'memory_limit_kb' => 128000,
            'is_published' => true,
            'languages' => [
                ['id' => $lang->id, 'starter_code' => 'print("hi")'],
            ],
        ]);

        $task = Task::where('slug', 'hello-judge0')->firstOrFail();
        $createRes->assertRedirect("/teacher/tasks/{$task->slug}/edit");

        $this->actingAs($teacher)->post("/teacher/tasks/{$task->slug}/test-cases", [
            'stdin' => "Ada\r\n",
            'expected_output' => "Hello Ada\r\n",
            'is_sample' => true,
            'points' => 50,
        ])->assertRedirect();

        $tc = $task->testCases()->firstOrFail();
        $this->assertSame("Ada\n", $tc->stdin);
        $this->assertSame("Hello Ada\n", $tc->expected_output);
    }

    public function test_student_cannot_view_unpublished_task_or_other_students_submission(): void
    {
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);
        $studentA = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $studentB = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $lang = JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);

        $draftTask = Task::create([
            'teacher_id' => $teacher->id,
            'title' => 'Secret Draft',
            'slug' => 'secret-draft',
            'description' => 'Hidden',
            'difficulty' => 'hard',
            'is_published' => false,
        ]);

        $this->actingAs($studentA)->get("/tasks/{$draftTask->slug}")->assertForbidden();

        $publishedTask = Task::create([
            'teacher_id' => $teacher->id,
            'title' => 'Public Task',
            'slug' => 'public-task',
            'description' => 'Open',
            'difficulty' => 'easy',
            'is_published' => true,
        ]);

        $submission = Submission::create([
            'task_id' => $publishedTask->id,
            'user_id' => $studentA->id,
            'judge_language_id' => $lang->id,
            'source_code' => 'print(1)',
            'mode' => Submission::MODE_SUBMIT,
            'status' => Submission::STATUS_GRADED,
        ]);

        $this->actingAs($studentB)->getJson("/submissions/{$submission->id}")->assertForbidden();
    }
}
