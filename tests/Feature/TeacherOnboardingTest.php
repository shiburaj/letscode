<?php

namespace Tests\Feature;

use App\Models\TeacherInviteToken;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TeacherOnboardingTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_student_registration_creates_student_without_request(): void
    {
        $res = $this->post('/register', [
            'name' => 'Jane Student',
            'email' => 'jane@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => User::ROLE_STUDENT,
        ]);

        $res->assertRedirect('/tasks');

        $user = User::where('email', 'jane@example.com')->firstOrFail();
        $this->assertSame(User::ROLE_STUDENT, $user->role);
        $this->assertNull($user->teacher_request_status);
    }

    public function test_teacher_registration_without_token_creates_pending_request_and_admin_can_approve_or_reject(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        // Applicant 1: approved
        $res = $this->post('/register', [
            'name' => 'Prof Pending',
            'email' => 'pending@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => User::ROLE_TEACHER,
            'teacher_request_note' => 'CS Faculty',
        ]);

        $res->assertRedirect('/tasks');

        $applicant = User::where('email', 'pending@example.com')->firstOrFail();
        $this->assertSame(User::ROLE_STUDENT, $applicant->role);
        $this->assertSame(User::TEACHER_REQUEST_PENDING, $applicant->teacher_request_status);
        $this->assertSame('CS Faculty', $applicant->teacher_request_note);

        // Cannot access teacher studio while pending
        $this->actingAs($applicant)->get('/teacher/tasks')->assertForbidden();

        // Admin approves
        $this->actingAs($admin)->post("/admin/teacher-requests/{$applicant->id}/approve")->assertRedirect();

        $applicant->refresh();
        $this->assertSame(User::ROLE_TEACHER, $applicant->role);
        $this->assertSame(User::TEACHER_REQUEST_APPROVED, $applicant->teacher_request_status);
        $this->assertNotNull($applicant->teacher_reviewed_at);

        $this->actingAs($applicant)->get('/teacher/tasks')->assertOk();

        // Applicant 2: rejected
        $rejected = User::factory()->create([
            'role' => User::ROLE_STUDENT,
            'teacher_request_status' => User::TEACHER_REQUEST_PENDING,
            'teacher_requested_at' => now(),
        ]);

        $this->actingAs($admin)->post("/admin/teacher-requests/{$rejected->id}/reject")->assertRedirect();

        $rejected->refresh();
        $this->assertSame(User::ROLE_STUDENT, $rejected->role);
        $this->assertSame(User::TEACHER_REQUEST_REJECTED, $rejected->teacher_request_status);
    }

    public function test_multi_use_teacher_invite_token_grants_instant_access_until_max_uses(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        $this->actingAs($admin)->post('/admin/invite-tokens', [
            'label' => 'CS Dept 2026',
            'max_uses' => 2,
        ])->assertRedirect();

        $token = TeacherInviteToken::firstOrFail();
        $this->assertSame('CS Dept 2026', $token->label);
        $this->assertSame(2, $token->max_uses);
        $this->assertSame(0, $token->uses_count);

        // Register link pre-fills invite token prop
        $this->post('/logout');
        $this->get('/register?invite='.strtolower($token->token))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/Register')
                ->where('initialInviteToken', $token->token)
            );

        // Use #1
        $this->post('/register', [
            'name' => 'Teacher One',
            'email' => 't1@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => User::ROLE_TEACHER,
            'invite_token' => $token->token,
        ])->assertRedirect('/teacher/tasks');

        $t1 = User::where('email', 't1@example.com')->firstOrFail();
        $this->assertSame(User::ROLE_TEACHER, $t1->role);
        $this->assertSame($token->id, $t1->teacher_invite_token_id);

        // Use #2 (lowercase normalized)
        $this->post('/logout');
        $this->post('/register', [
            'name' => 'Teacher Two',
            'email' => 't2@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => User::ROLE_TEACHER,
            'invite_token' => strtolower($token->token),
        ])->assertRedirect('/teacher/tasks');

        $this->assertSame(2, $token->fresh()->uses_count);
        $this->assertSame('exhausted', $token->fresh()->statusLabel());

        // Use #3 rejected (exhausted)
        $this->post('/logout');
        $this->post('/register', [
            'name' => 'Teacher Three',
            'email' => 't3@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => User::ROLE_TEACHER,
            'invite_token' => $token->token,
        ])->assertSessionHasErrors('invite_token');

        $this->assertDatabaseMissing('users', ['email' => 't3@example.com']);
    }

    public function test_revoked_expired_and_invalid_invite_tokens_are_rejected(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        $revoked = TeacherInviteToken::create([
            'token' => 'TCH-REVOKED12345',
            'created_by' => $admin->id,
            'is_active' => false,
        ]);

        $expired = TeacherInviteToken::create([
            'token' => 'TCH-EXPIRED12345',
            'created_by' => $admin->id,
            'is_active' => true,
            'expires_at' => now()->subMinute(),
        ]);

        foreach (['TCH-DOESNOTEXIST', $revoked->token, $expired->token] as $idx => $code) {
            $this->post('/register', [
                'name' => "Bad {$idx}",
                'email' => "bad{$idx}@example.com",
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
                'role' => User::ROLE_TEACHER,
                'invite_token' => $code,
            ])->assertSessionHasErrors('invite_token');
        }

        // Toggle revoked token back to active and delete it as admin
        $this->actingAs($admin)->post("/admin/invite-tokens/{$revoked->id}/toggle")->assertRedirect();
        $this->assertTrue($revoked->fresh()->is_active);
        $this->actingAs($admin)->delete("/admin/invite-tokens/{$revoked->id}")->assertRedirect();
        $this->assertDatabaseMissing('teacher_invite_tokens', ['id' => $revoked->id]);
    }

    public function test_non_admins_cannot_manage_teacher_requests_or_invite_tokens(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);

        $this->actingAs($teacher)->post('/admin/invite-tokens', [])->assertForbidden();
        $this->actingAs($teacher)->post("/admin/teacher-requests/{$student->id}/approve")->assertForbidden();
        $this->actingAs($student)->post("/admin/teacher-requests/{$student->id}/reject")->assertForbidden();
    }
}
