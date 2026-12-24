<?php

namespace Tests\Feature;

use App\Models\Classroom;
use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use App\Support\TaskStats;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TaskStatsAndTotdTest extends TestCase
{
    use RefreshDatabase;

    private function seedBasics(): array
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);
        $studentA = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $studentB = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $studentC = User::factory()->create(['role' => User::ROLE_STUDENT]);

        $python = JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);

        $taskOne = Task::create([
            'teacher_id' => $teacher->id,
            'title' => 'Sum Two Numbers',
            'slug' => 'sum-two-numbers',
            'description' => 'Read two integers and print their sum.',
            'difficulty' => 'easy',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PUBLIC,
        ]);
        $taskOne->languages()->sync([$python->id => ['starter_code' => '']]);
        $taskOne->testCases()->create([
            'stdin' => "2 3\n",
            'expected_output' => "5\n",
            'is_sample' => true,
            'points' => 100,
            'sort_order' => 1,
        ]);

        $taskTwo = Task::create([
            'teacher_id' => $teacher->id,
            'title' => 'Graph Shortest Path',
            'slug' => 'graph-shortest-path',
            'description' => 'Find the shortest path in a weighted graph.',
            'difficulty' => 'hard',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PUBLIC,
        ]);
        $taskTwo->languages()->sync([$python->id => ['starter_code' => '']]);
        $taskTwo->testCases()->create([
            'stdin' => "1\n",
            'expected_output' => "0\n",
            'is_sample' => true,
            'points' => 100,
            'sort_order' => 1,
        ]);

        return compact('admin', 'teacher', 'studentA', 'studentB', 'studentC', 'python', 'taskOne', 'taskTwo');
    }

    public function test_task_stats_calculates_distinct_users_and_ignores_run_mode(): void
    {
        $env = $this->seedBasics();
        $task = $env['taskOne'];
        $langId = $env['python']->id;

        // Student A: 1 WA submit, 1 AC submit, 1 AC run (run should be ignored)
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentA']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(0)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Wrong Answer',
            'score' => 0,
            'max_score' => 100,
        ]);
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentA']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(5)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
        ]);
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentA']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(5) # second AC',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
        ]);
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentC']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_RUN,
            'source_code' => 'print(5)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
        ]);

        // Student B: 1 WA submit
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentB']->id,
            'judge_language_id' => $langId,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(1)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Wrong Answer',
            'score' => 0,
            'max_score' => 100,
        ]);

        $stats = TaskStats::forTasks([$task->id, $env['taskTwo']->id]);

        $this->assertSame(4, $stats[$task->id]['submissions_count']);
        $this->assertSame(2, $stats[$task->id]['attempted_by']);
        $this->assertSame(1, $stats[$task->id]['solved_by']);
        $this->assertSame(2, $stats[$task->id]['accepted_submissions']);
        $this->assertSame(50, $stats[$task->id]['acceptance_rate']);
        $this->assertArrayNotHasKey($env['taskTwo']->id, $stats);
    }

    public function test_teacher_toggle_marks_single_task_of_the_day_and_students_are_forbidden(): void
    {
        $env = $this->seedBasics();
        $taskOne = $env['taskOne'];
        $taskTwo = $env['taskTwo'];

        // Student forbidden
        $this->actingAs($env['studentA'])
            ->post("/teacher/tasks/{$taskOne->slug}/task-of-the-day")
            ->assertForbidden();

        // Teacher marks taskOne
        $this->actingAs($env['teacher'])
            ->post("/teacher/tasks/{$taskOne->slug}/task-of-the-day")
            ->assertRedirect();

        $this->assertTrue($taskOne->fresh()->is_task_of_the_day);
        $this->assertNotNull($taskOne->fresh()->task_of_the_day_at);
        $this->assertFalse($taskTwo->fresh()->is_task_of_the_day);

        // Teacher marks taskTwo -> unsets taskOne
        $this->actingAs($env['teacher'])
            ->post("/teacher/tasks/{$taskTwo->slug}/task-of-the-day")
            ->assertRedirect();

        $this->assertFalse($taskOne->fresh()->is_task_of_the_day);
        $this->assertNull($taskOne->fresh()->task_of_the_day_at);
        $this->assertTrue($taskTwo->fresh()->is_task_of_the_day);

        // Toggling taskTwo again clears it
        $this->actingAs($env['teacher'])
            ->post("/teacher/tasks/{$taskTwo->slug}/task-of-the-day")
            ->assertRedirect();

        $this->assertFalse($taskTwo->fresh()->is_task_of_the_day);
        $this->assertNull($taskTwo->fresh()->task_of_the_day_at);
    }

    public function test_teacher_form_create_and_update_sets_task_of_the_day(): void
    {
        $env = $this->seedBasics();
        $env['taskOne']->markAsTaskOfTheDay();

        $this->actingAs($env['teacher'])
            ->post('/teacher/tasks', [
                'title' => 'New Daily Challenge',
                'description' => 'Daily markdown problem statement.',
                'difficulty' => 'medium',
                'time_limit_sec' => 2,
                'memory_limit_kb' => 128000,
                'is_published' => true,
                'is_task_of_the_day' => true,
                'visibility' => Task::VISIBILITY_PUBLIC,
                'languages' => [
                    ['id' => $env['python']->id, 'starter_code' => ''],
                ],
            ])
            ->assertRedirect();

        $newTask = Task::where('title', 'New Daily Challenge')->firstOrFail();
        $this->assertTrue($newTask->is_task_of_the_day);
        $this->assertFalse($env['taskOne']->fresh()->is_task_of_the_day);

        // Uncheck on update
        $this->actingAs($env['teacher'])
            ->put("/teacher/tasks/{$newTask->slug}", [
                'title' => $newTask->title,
                'description' => $newTask->description,
                'difficulty' => 'medium',
                'time_limit_sec' => 2,
                'memory_limit_kb' => 128000,
                'is_published' => true,
                'is_task_of_the_day' => false,
                'visibility' => Task::VISIBILITY_PUBLIC,
                'languages' => [
                    ['id' => $env['python']->id, 'starter_code' => ''],
                ],
            ])
            ->assertRedirect();

        $this->assertFalse($newTask->fresh()->is_task_of_the_day);
    }

    public function test_student_tasks_page_exposes_stats_and_hides_inaccessible_totd(): void
    {
        $env = $this->seedBasics();
        $taskOne = $env['taskOne'];

        Submission::create([
            'task_id' => $taskOne->id,
            'user_id' => $env['studentA']->id,
            'judge_language_id' => $env['python']->id,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(5)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
        ]);

        $taskOne->markAsTaskOfTheDay();

        // Accessible TOTD is highlighted with stats even when search excludes it from the main list
        $this->actingAs($env['studentB'])
            ->get('/tasks?search=nonexistent-filter-xyz')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Student/Tasks/Index')
                ->has('tasks', 0)
                ->where('task_of_the_day.id', $taskOne->id)
                ->where('task_of_the_day.solved_by', 1)
                ->where('task_of_the_day.attempted_by', 1)
                ->where('task_of_the_day.total_submissions', 1)
                ->where('task_of_the_day.acceptance_rate', 100)
                ->where('task_of_the_day.progress_status', 'todo')
            );

        // Private TOTD is NOT leaked to students who haven't unlocked it
        $privateTask = Task::create([
            'teacher_id' => $env['teacher']->id,
            'title' => 'Secret Exam Task',
            'slug' => 'secret-exam-task',
            'description' => 'Hidden exam.',
            'difficulty' => 'hard',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PRIVATE,
            'access_code' => '123456',
        ]);
        $privateTask->markAsTaskOfTheDay();

        $this->actingAs($env['studentB'])
            ->get('/tasks')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Student/Tasks/Index')
                ->where('task_of_the_day', null)
            );

        // Once unlocked, student sees the private TOTD
        $privateTask->unlockedByUsers()->attach($env['studentB']->id, ['unlocked_at' => now()]);

        $this->actingAs($env['studentB'])
            ->get('/tasks')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Student/Tasks/Index')
                ->where('task_of_the_day.id', $privateTask->id)
            );
    }

    public function test_teacher_class_student_class_and_admin_pages_expose_task_stats_and_totd(): void
    {
        $env = $this->seedBasics();
        $classroom = Classroom::create([
            'teacher_id' => $env['teacher']->id,
            'name' => 'CS101',
            'join_code' => 'ABC123',
        ]);
        $classroom->students()->attach($env['studentA']->id, ['joined_at' => now()]);

        $env['taskOne']->update(['classroom_id' => $classroom->id]);
        $env['taskOne']->markAsTaskOfTheDay();

        Submission::create([
            'task_id' => $env['taskOne']->id,
            'user_id' => $env['studentA']->id,
            'judge_language_id' => $env['python']->id,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print(5)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
        ]);

        $this->actingAs($env['teacher'])
            ->get('/teacher/tasks')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Teacher/Tasks/Index')
                ->where('tasks.1.is_task_of_the_day', true)
                ->where('tasks.1.solved_by', 1)
                ->where('tasks.1.attempted_by', 1)
                ->where('tasks.1.submit_count', 1)
                ->where('tasks.1.acceptance_rate', 100)
            );

        $this->actingAs($env['teacher'])
            ->get("/teacher/classes/{$classroom->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Teacher/Classes/Show')
                ->where('tasks.0.is_task_of_the_day', true)
                ->where('tasks.0.solved_by', 1)
                ->where('tasks.0.acceptance_rate', 100)
            );

        $this->actingAs($env['studentA'])
            ->get("/classes/{$classroom->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Student/Classes/Show')
                ->where('tasks.0.is_task_of_the_day', true)
                ->where('tasks.0.solved_by', 1)
                ->where('tasks.0.total_submissions', 1)
                ->where('tasks.0.acceptance_rate', 100)
            );

        Http::fake([
            '*/about' => Http::response(['version' => '1.13.1'], 200),
        ]);

        $this->actingAs($env['admin'])
            ->get('/admin')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Dashboard')
                ->where('tasks.1.is_task_of_the_day', true)
                ->where('tasks.1.solved_by', 1)
                ->where('tasks.1.attempted_by', 1)
                ->where('tasks.1.submit_count', 1)
                ->where('tasks.1.acceptance_rate', 100)
            );
    }

    public function test_task_stats_page_and_ide_tab_expose_detailed_anonymized_stats(): void
    {
        $env = $this->seedBasics();
        $task = $env['taskOne'];

        // Student A: WA then AC (2 attempts to solve)
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentA']->id,
            'judge_language_id' => $env['python']->id,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print("secret-a")',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Wrong Answer',
            'score' => 0,
            'max_score' => 100,
            'submitted_at' => now(),
        ]);
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentA']->id,
            'judge_language_id' => $env['python']->id,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'print("secret-ac")',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
            'max_time_ms' => 40,
            'max_memory_kb' => 8192,
            'submitted_at' => now(),
        ]);

        // Student B: TLE in a different language
        $js = JudgeLanguage::create([
            'judge0_id' => 63,
            'name' => 'JavaScript (Node.js)',
            'monaco_language' => 'javascript',
            'is_active' => true,
        ]);
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentB']->id,
            'judge_language_id' => $js->id,
            'mode' => Submission::MODE_SUBMIT,
            'source_code' => 'while(true){}',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Time Limit Exceeded',
            'score' => 0,
            'max_score' => 100,
            'submitted_at' => now(),
        ]);

        // Run mode must be excluded from stats
        Submission::create([
            'task_id' => $task->id,
            'user_id' => $env['studentC']->id,
            'judge_language_id' => $env['python']->id,
            'mode' => Submission::MODE_RUN,
            'source_code' => 'print(1)',
            'status' => Submission::STATUS_GRADED,
            'verdict' => 'Accepted',
            'score' => 100,
            'max_score' => 100,
            'submitted_at' => now(),
        ]);

        // Full stats page
        $this->actingAs($env['studentB'])
            ->get("/tasks/{$task->slug}/stats")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Student/Tasks/Stats')
                ->where('stats.summary.total_submissions', 3)
                ->where('stats.summary.accepted_submissions', 1)
                ->where('stats.summary.attempted_by', 2)
                ->where('stats.summary.solved_by', 1)
                ->where('stats.summary.acceptance_rate', 33)
                ->where('stats.summary.solve_rate', 50)
                ->where('stats.summary.avg_attempts_to_solve', 2)
                ->where('stats.summary.avg_best_score', 50)
                ->where('stats.performance.fastest_time_ms', 40)
                ->where('stats.performance.min_memory_kb', 8192)
                ->has('stats.verdicts', 3)
                ->has('stats.languages', 2)
                ->has('stats.activity', 14)
                ->where('stats.viewer.status', 'attempted')
                ->where('stats.viewer.attempts_count', 1)
            );

        // IDE task attempt view also receives task_stats
        $this->actingAs($env['studentA'])
            ->get("/tasks/{$task->slug}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Student/Tasks/Show')
                ->where('task_stats.summary.solved_by', 1)
                ->where('task_stats.summary.total_submissions', 3)
                ->where('task_stats.viewer.status', 'solved')
                ->where('task_stats.viewer.fastest_time_ms', 40)
            );

        // Private task stats page is forbidden until unlocked
        $privateTask = Task::create([
            'teacher_id' => $env['teacher']->id,
            'title' => 'Private Stats Task',
            'slug' => 'private-stats-task',
            'description' => 'Hidden.',
            'difficulty' => 'hard',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PRIVATE,
            'access_code' => '654321',
        ]);

        $this->actingAs($env['studentB'])
            ->get("/tasks/{$privateTask->slug}/stats")
            ->assertForbidden();

        $privateTask->unlockedByUsers()->attach($env['studentB']->id, ['unlocked_at' => now()]);

        $this->actingAs($env['studentB'])
            ->get("/tasks/{$privateTask->slug}/stats")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Student/Tasks/Stats')
                ->where('stats.summary.total_submissions', 0)
            );
    }
}
