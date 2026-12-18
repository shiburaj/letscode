<?php

namespace Tests\Feature;

use App\Models\Classroom;
use App\Models\JudgeLanguage;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClassroomAndPrivateTaskTest extends TestCase
{
    use RefreshDatabase;

    private function createLanguage(): JudgeLanguage
    {
        return JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);
    }

    public function test_private_task_requires_six_digit_code_to_view_and_list(): void
    {
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);
        $student = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $lang = $this->createLanguage();

        $this->actingAs($teacher)->post('/teacher/tasks', [
            'title' => 'Secret Quiz',
            'description' => 'Hidden until unlocked.',
            'difficulty' => 'medium',
            'time_limit_sec' => 2,
            'memory_limit_kb' => 128000,
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PRIVATE,
            'languages' => [['id' => $lang->id, 'starter_code' => '']],
        ])->assertRedirect();

        $task = Task::where('slug', 'secret-quiz')->firstOrFail();
        $this->assertSame(Task::VISIBILITY_PRIVATE, $task->visibility);
        $this->assertMatchesRegularExpression('/^\d{6}$/', (string) $task->access_code);

        // Not accessible before unlocking
        $this->actingAs($student)->get("/tasks/{$task->slug}")->assertForbidden();
        $this->assertFalse(Task::accessibleTo($student)->where('id', $task->id)->exists());

        // Wrong code fails
        $wrongCode = $task->access_code === '000000' ? '111111' : '000000';
        $this->actingAs($student)->post('/tasks/unlock', ['code' => $wrongCode])->assertSessionHasErrors('code');
        $this->actingAs($student)->get("/tasks/{$task->slug}")->assertForbidden();

        // Correct 6-digit code unlocks and redirects to task
        $this->actingAs($student)
            ->post('/tasks/unlock', ['code' => $task->access_code])
            ->assertRedirect("/tasks/{$task->slug}");

        $this->actingAs($student)->get("/tasks/{$task->slug}")->assertOk();
        $this->assertTrue(Task::accessibleTo($student)->where('id', $task->id)->exists());
    }

    public function test_classroom_tasks_are_visible_to_enrolled_students_only(): void
    {
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);
        $enrolledStudent = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $outsiderStudent = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $lang = $this->createLanguage();

        $this->actingAs($teacher)->post('/teacher/classes', [
            'name' => 'Algorithms 101',
            'section' => 'Sec A',
        ])->assertRedirect();

        $classroom = Classroom::firstOrFail();

        // Create a public task inside the class and a private task inside the class
        $publicClassTask = Task::create([
            'teacher_id' => $teacher->id,
            'classroom_id' => $classroom->id,
            'title' => 'Class Homework 1',
            'slug' => 'class-homework-1',
            'description' => 'For class members.',
            'difficulty' => 'easy',
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PUBLIC,
        ]);
        $publicClassTask->languages()->sync([$lang->id => ['starter_code' => '']]);

        $privateClassTask = Task::create([
            'teacher_id' => $teacher->id,
            'classroom_id' => $classroom->id,
            'title' => 'Class Midterm',
            'slug' => 'class-midterm',
            'description' => 'Requires 6-digit code.',
            'difficulty' => 'hard',
            'is_published' => true,
            'visibility' => Task::VISIBILITY_PRIVATE,
            'access_code' => '654321',
        ]);

        // Before joining, neither student can view the class or its tasks
        $this->actingAs($enrolledStudent)->get("/classes/{$classroom->id}")->assertForbidden();
        $this->actingAs($enrolledStudent)->get("/tasks/{$publicClassTask->slug}")->assertForbidden();

        // Enrolled student joins via join_code
        $this->actingAs($enrolledStudent)
            ->post('/classes/join', ['join_code' => strtolower($classroom->join_code)])
            ->assertRedirect("/classes/{$classroom->id}");

        // Enrolled student can view the class and its public task, but NOT the private task until unlocked
        $this->actingAs($enrolledStudent)->get("/classes/{$classroom->id}")->assertOk();
        $this->actingAs($enrolledStudent)->get("/tasks/{$publicClassTask->slug}")->assertOk();
        $this->actingAs($enrolledStudent)->get("/tasks/{$privateClassTask->slug}")->assertForbidden();

        // Outsider still cannot access public class task
        $this->actingAs($outsiderStudent)->get("/tasks/{$publicClassTask->slug}")->assertForbidden();

        // Enrolled student unlocks the private class task with 6-digit code
        $this->actingAs($enrolledStudent)
            ->post('/tasks/unlock', ['code' => '654321'])
            ->assertRedirect("/tasks/{$privateClassTask->slug}");
        $this->actingAs($enrolledStudent)->get("/tasks/{$privateClassTask->slug}")->assertOk();

        // Leaving class removes access to public class task
        $this->actingAs($enrolledStudent)->delete("/classes/{$classroom->id}/leave")->assertRedirect('/classes');
        $this->actingAs($enrolledStudent)->get("/tasks/{$publicClassTask->slug}")->assertForbidden();
    }
}
