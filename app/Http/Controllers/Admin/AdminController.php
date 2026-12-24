<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Models\TeacherInviteToken;
use App\Models\User;
use App\Services\Judge0Service;
use App\Support\TaskStats;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminController extends Controller
{
    public function index(Judge0Service $judge0): Response
    {
        $judge0Status = ['online' => false, 'version' => null, 'error' => null];
        try {
            $about = $judge0->getAbout();
            $judge0Status = [
                'online' => true,
                'version' => $about['version'] ?? 'unknown',
                'error' => null,
            ];
        } catch (\Throwable $e) {
            $judge0Status['error'] = $e->getMessage();
        }

        $stats = [
            'total_users' => User::count(),
            'students' => User::where('role', User::ROLE_STUDENT)->count(),
            'teachers' => User::where('role', User::ROLE_TEACHER)->count(),
            'admins' => User::where('role', User::ROLE_ADMIN)->count(),
            'pending_teacher_requests' => User::where('role', User::ROLE_STUDENT)
                ->where('teacher_request_status', User::TEACHER_REQUEST_PENDING)
                ->count(),
            'active_invite_tokens' => TeacherInviteToken::where('is_active', true)->count(),
            'classrooms' => Classroom::count(),
            'tasks' => Task::count(),
            'published_tasks' => Task::where('is_published', true)->count(),
            'submissions' => Submission::where('mode', Submission::MODE_SUBMIT)->count(),
            'accepted_submissions' => Submission::where('mode', Submission::MODE_SUBMIT)->where('verdict', 'Accepted')->count(),
        ];

        $users = User::query()
            ->withCount(['tasks', 'teachingClassrooms', 'enrolledClassrooms', 'submissions'])
            ->orderByDesc('id')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role,
                'teacher_request_status' => $u->teacher_request_status,
                'tasks_count' => $u->tasks_count,
                'teaching_classrooms_count' => $u->teaching_classrooms_count,
                'enrolled_classrooms_count' => $u->enrolled_classrooms_count,
                'submissions_count' => $u->submissions_count,
                'created_at' => $u->created_at?->toIso8601String(),
            ]);

        $teacherRequests = User::query()
            ->where('role', User::ROLE_STUDENT)
            ->where('teacher_request_status', User::TEACHER_REQUEST_PENDING)
            ->orderBy('teacher_requested_at')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'note' => $u->teacher_request_note,
                'requested_at' => $u->teacher_requested_at?->toIso8601String(),
            ]);

        $inviteTokens = TeacherInviteToken::query()
            ->with('creator:id,name')
            ->latest('id')
            ->get()
            ->map(fn (TeacherInviteToken $token) => [
                'id' => $token->id,
                'token' => $token->token,
                'label' => $token->label,
                'creator_name' => $token->creator?->name,
                'max_uses' => $token->max_uses,
                'uses_count' => $token->uses_count,
                'expires_at' => $token->expires_at?->toIso8601String(),
                'is_active' => $token->is_active,
                'status' => $token->statusLabel(),
                'created_at' => $token->created_at?->toIso8601String(),
            ]);

        $classrooms = Classroom::query()
            ->with('teacher:id,name,email')
            ->withCount(['students', 'tasks'])
            ->latest('id')
            ->get()
            ->map(fn (Classroom $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'section' => $c->section,
                'join_code' => $c->join_code,
                'teacher_name' => $c->teacher?->name,
                'students_count' => $c->students_count,
                'tasks_count' => $c->tasks_count,
            ]);

        $rawTasks = Task::query()
            ->with(['teacher:id,name', 'classroom:id,name'])
            ->withCount('testCases')
            ->latest('id')
            ->get();

        $statsByTask = TaskStats::forTasks($rawTasks->pluck('id'));

        $tasks = $rawTasks->map(function (Task $t) use ($statsByTask) {
            $stats = $statsByTask[$t->id] ?? TaskStats::empty();

            return [
                'id' => $t->id,
                'title' => $t->title,
                'slug' => $t->slug,
                'difficulty' => $t->difficulty,
                'is_published' => $t->is_published,
                'is_task_of_the_day' => $t->is_task_of_the_day,
                'visibility' => $t->visibility,
                'access_code' => $t->access_code,
                'teacher_name' => $t->teacher?->name,
                'classroom_name' => $t->classroom?->name,
                'test_cases_count' => $t->test_cases_count,
                'submit_count' => $stats['submissions_count'],
                'attempted_by' => $stats['attempted_by'],
                'solved_by' => $stats['solved_by'],
                'acceptance_rate' => $stats['acceptance_rate'],
            ];
        });

        $languages = JudgeLanguage::query()
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get(['id', 'judge0_id', 'name', 'monaco_language', 'is_active']);

        return Inertia::render('Admin/Dashboard', [
            'stats' => $stats,
            'judge0' => $judge0Status,
            'users' => $users,
            'teacher_requests' => $teacherRequests,
            'invite_tokens' => $inviteTokens,
            'classrooms' => $classrooms,
            'tasks' => $tasks,
            'languages' => $languages,
        ]);
    }

    public function storeUser(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in([User::ROLE_STUDENT, User::ROLE_TEACHER, User::ROLE_ADMIN])],
        ]);

        User::create($validated);

        return back()->with('success', "Created user {$validated['email']} ({$validated['role']}).");
    }

    public function updateUser(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::in([User::ROLE_STUDENT, User::ROLE_TEACHER, User::ROLE_ADMIN])],
            'password' => ['nullable', 'string', 'min:8'],
        ]);

        if ($request->user()->id === $user->id && $validated['role'] !== User::ROLE_ADMIN) {
            return back()->with('error', 'You cannot remove your own admin role.');
        }

        $payload = [
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => $validated['role'],
        ];

        if (! empty($validated['password'])) {
            $payload['password'] = $validated['password'];
        }

        if ($validated['role'] === User::ROLE_TEACHER && $user->teacher_request_status === User::TEACHER_REQUEST_PENDING) {
            $payload['teacher_request_status'] = User::TEACHER_REQUEST_APPROVED;
            $payload['teacher_reviewed_at'] = now();
        }

        $user->update($payload);

        return back()->with('success', "Updated {$user->name}.");
    }

    public function approveTeacherRequest(User $user): RedirectResponse
    {
        if ($user->role === User::ROLE_ADMIN) {
            return back()->with('error', 'Admin accounts do not require approval.');
        }

        $user->update([
            'role' => User::ROLE_TEACHER,
            'teacher_request_status' => User::TEACHER_REQUEST_APPROVED,
            'teacher_reviewed_at' => now(),
        ]);

        return back()->with('success', "Approved {$user->name} as a Teacher.");
    }

    public function rejectTeacherRequest(User $user): RedirectResponse
    {
        if ($user->role !== User::ROLE_STUDENT) {
            return back()->with('error', 'Only pending student requests can be rejected.');
        }

        $user->update([
            'teacher_request_status' => User::TEACHER_REQUEST_REJECTED,
            'teacher_reviewed_at' => now(),
        ]);

        return back()->with('success', "Rejected teacher request from {$user->name}.");
    }

    public function storeInviteToken(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'label' => ['nullable', 'string', 'max:255'],
            'max_uses' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'expires_at' => ['nullable', 'date', 'after:now'],
        ]);

        $token = TeacherInviteToken::create([
            'token' => TeacherInviteToken::generateUniqueToken(),
            'label' => trim((string) ($validated['label'] ?? '')) ?: null,
            'created_by' => $request->user()->id,
            'max_uses' => ! empty($validated['max_uses']) ? (int) $validated['max_uses'] : null,
            'uses_count' => 0,
            'expires_at' => $validated['expires_at'] ?? null,
            'is_active' => true,
        ]);

        return back()->with('success', "Created teacher invite token: {$token->token}");
    }

    public function toggleInviteToken(TeacherInviteToken $token): RedirectResponse
    {
        $token->update(['is_active' => ! $token->is_active]);

        return back()->with(
            'success',
            $token->is_active
                ? "Reactivated invite token {$token->token}."
                : "Revoked invite token {$token->token}."
        );
    }

    public function destroyInviteToken(TeacherInviteToken $token): RedirectResponse
    {
        $code = $token->token;
        $token->delete();

        return back()->with('success', "Deleted invite token {$code}.");
    }

    public function destroyUser(Request $request, User $user): RedirectResponse
    {
        if ($request->user()->id === $user->id) {
            return back()->with('error', 'You cannot delete your own account.');
        }

        $email = $user->email;
        $user->delete();

        return back()->with('success', "Deleted user {$email}.");
    }

    public function toggleLanguage(JudgeLanguage $language): RedirectResponse
    {
        $language->update(['is_active' => ! $language->is_active]);

        return back()->with(
            'success',
            $language->is_active
                ? "Enabled {$language->name}."
                : "Disabled {$language->name}."
        );
    }

    public function syncLanguages(): RedirectResponse
    {
        try {
            Artisan::call('judge0:sync-languages');

            return back()->with('success', trim(Artisan::output()) ?: 'Synced Judge0 languages.');
        } catch (\Throwable $e) {
            return back()->with('error', 'Failed to sync Judge0 languages: '.$e->getMessage());
        }
    }
}
