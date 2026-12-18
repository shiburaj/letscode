<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use App\Services\Judge0Service;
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
                'tasks_count' => $u->tasks_count,
                'teaching_classrooms_count' => $u->teaching_classrooms_count,
                'enrolled_classrooms_count' => $u->enrolled_classrooms_count,
                'submissions_count' => $u->submissions_count,
                'created_at' => $u->created_at?->toIso8601String(),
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

        $tasks = Task::query()
            ->with(['teacher:id,name', 'classroom:id,name'])
            ->withCount(['testCases', 'submissions as submit_count' => fn ($q) => $q->where('mode', Submission::MODE_SUBMIT)])
            ->latest('id')
            ->get()
            ->map(fn (Task $t) => [
                'id' => $t->id,
                'title' => $t->title,
                'slug' => $t->slug,
                'difficulty' => $t->difficulty,
                'is_published' => $t->is_published,
                'visibility' => $t->visibility,
                'access_code' => $t->access_code,
                'teacher_name' => $t->teacher?->name,
                'classroom_name' => $t->classroom?->name,
                'test_cases_count' => $t->test_cases_count,
                'submit_count' => $t->submit_count,
            ]);

        $languages = JudgeLanguage::query()
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get(['id', 'judge0_id', 'name', 'monaco_language', 'is_active']);

        return Inertia::render('Admin/Dashboard', [
            'stats' => $stats,
            'judge0' => $judge0Status,
            'users' => $users,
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

        $user->update($payload);

        return back()->with('success', "Updated {$user->name}.");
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
