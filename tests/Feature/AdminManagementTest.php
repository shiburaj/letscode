<?php

namespace Tests\Feature;

use App\Models\JudgeLanguage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AdminManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_sync_creates_and_updates_admin_from_config(): void
    {
        config([
            'admin.name' => 'Root Admin',
            'admin.email' => 'root-admin@letscode.test',
            'admin.password' => 'SuperSecret99!',
        ]);

        $this->artisan('admin:sync')->assertSuccessful();

        $admin = User::where('email', 'root-admin@letscode.test')->firstOrFail();
        $this->assertSame(User::ROLE_ADMIN, $admin->role);
        $this->assertSame('Root Admin', $admin->name);
        $this->assertTrue(Hash::check('SuperSecret99!', $admin->password));

        // Login redirects admin to /admin
        $this->post('/login', [
            'email' => 'root-admin@letscode.test',
            'password' => 'SuperSecret99!',
        ])->assertRedirect('/admin');
    }

    public function test_non_admins_cannot_access_admin_panel(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);

        $this->actingAs($student)->get('/admin')->assertForbidden();
        $this->actingAs($teacher)->get('/admin')->assertForbidden();
        $this->actingAs($teacher)->post('/admin/users', [])->assertForbidden();
    }

    public function test_admin_can_view_dashboard_manage_users_and_toggle_languages(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $lang = JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);

        Http::fake([
            '*/about' => Http::response(['version' => '1.13.1'], 200),
        ]);

        $this->actingAs($admin)->get('/admin')->assertOk();

        // Create a teacher via admin panel
        $this->actingAs($admin)->post('/admin/users', [
            'name' => 'New Teacher',
            'email' => 'newteacher@letscode.test',
            'password' => 'Password123!',
            'role' => User::ROLE_TEACHER,
        ])->assertRedirect();

        $created = User::where('email', 'newteacher@letscode.test')->firstOrFail();
        $this->assertSame(User::ROLE_TEACHER, $created->role);

        // Update role to student
        $this->actingAs($admin)->put("/admin/users/{$created->id}", [
            'name' => 'Demoted User',
            'email' => 'newteacher@letscode.test',
            'role' => User::ROLE_STUDENT,
        ])->assertRedirect();
        $this->assertSame(User::ROLE_STUDENT, $created->fresh()->role);

        // Toggle language
        $this->actingAs($admin)->post("/admin/languages/{$lang->id}/toggle")->assertRedirect();
        $this->assertFalse($lang->fresh()->is_active);

        // Delete created user
        $this->actingAs($admin)->delete("/admin/users/{$created->id}")->assertRedirect();
        $this->assertDatabaseMissing('users', ['id' => $created->id]);

        // Cannot delete self
        $this->actingAs($admin)->delete("/admin/users/{$admin->id}")->assertSessionHas('error');
        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }
}
