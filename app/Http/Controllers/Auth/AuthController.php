<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\TeacherInviteToken;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AuthController extends Controller
{
    public function showLogin(): Response
    {
        $isProduction = app()->isProduction();

        return Inertia::render('Auth/Login', [
            'showDemoAccounts' => ! $isProduction,
            'demoAccounts' => $isProduction ? [] : [
                [
                    'label' => 'Fill Teacher',
                    'email' => 'teacher@letscode.test',
                    'password' => 'password',
                    'variant' => 'sky',
                ],
                [
                    'label' => 'Fill Student',
                    'email' => 'student@letscode.test',
                    'password' => 'password',
                    'variant' => 'emerald',
                ],
            ],
        ]);
    }

    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            return back()
                ->withErrors(['email' => 'Invalid email or password.'])
                ->onlyInput('email');
        }

        $request->session()->regenerate();

        $user = $request->user();

        if ($user->isAdmin()) {
            return redirect()->intended(route('admin.dashboard'));
        }

        return redirect()->intended(
            $user->isTeacher() ? route('teacher.tasks.index') : route('tasks.index')
        );
    }

    public function showRegister(Request $request): Response
    {
        $inviteCode = strtoupper(trim((string) $request->query('invite', '')));

        return Inertia::render('Auth/Register', [
            'initialInviteToken' => $inviteCode !== '' ? $inviteCode : null,
        ]);
    }

    public function register(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'role' => ['required', Rule::in([User::ROLE_STUDENT, User::ROLE_TEACHER])],
            'invite_token' => ['nullable', 'string', 'max:64'],
            'teacher_request_note' => ['nullable', 'string', 'max:500'],
        ]);

        $wantsTeacher = $validated['role'] === User::ROLE_TEACHER;
        $rawToken = strtoupper(trim((string) ($validated['invite_token'] ?? '')));

        $user = DB::transaction(function () use ($validated, $wantsTeacher, $rawToken) {
            if (! $wantsTeacher) {
                return User::create([
                    'name' => $validated['name'],
                    'email' => $validated['email'],
                    'password' => $validated['password'],
                    'role' => User::ROLE_STUDENT,
                ]);
            }

            // Option 2: Teacher Invite Token (multi-use supported)
            if ($rawToken !== '') {
                $invite = TeacherInviteToken::query()
                    ->where('token', $rawToken)
                    ->lockForUpdate()
                    ->first();

                if (! $invite) {
                    throw ValidationException::withMessages([
                        'invite_token' => 'Invalid teacher invite token.',
                    ]);
                }

                if (! $invite->is_active) {
                    throw ValidationException::withMessages([
                        'invite_token' => 'This teacher invite token has been revoked.',
                    ]);
                }

                if ($invite->isExpired()) {
                    throw ValidationException::withMessages([
                        'invite_token' => 'This teacher invite token has expired.',
                    ]);
                }

                if ($invite->isExhausted()) {
                    throw ValidationException::withMessages([
                        'invite_token' => 'This teacher invite token has reached its maximum number of uses.',
                    ]);
                }

                $invite->increment('uses_count');

                return User::create([
                    'name' => $validated['name'],
                    'email' => $validated['email'],
                    'password' => $validated['password'],
                    'role' => User::ROLE_TEACHER,
                    'teacher_request_status' => User::TEACHER_REQUEST_APPROVED,
                    'teacher_requested_at' => now(),
                    'teacher_reviewed_at' => now(),
                    'teacher_invite_token_id' => $invite->id,
                ]);
            }

            // Option 1 + 3: No invite token => create as student with pending teacher request
            return User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'role' => User::ROLE_STUDENT,
                'teacher_request_status' => User::TEACHER_REQUEST_PENDING,
                'teacher_request_note' => trim((string) ($validated['teacher_request_note'] ?? '')) ?: null,
                'teacher_requested_at' => now(),
            ]);
        });

        Auth::login($user);
        $request->session()->regenerate();

        if ($user->isTeacher()) {
            return redirect()
                ->route('teacher.tasks.index')
                ->with('success', 'Teacher invite token accepted! Welcome to Teacher Studio.');
        }

        if ($user->hasPendingTeacherRequest()) {
            return redirect()
                ->route('tasks.index')
                ->with('success', 'Account created! Your request for a Teacher account is pending admin approval.');
        }

        return redirect()->route('tasks.index');
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
