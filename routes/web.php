<?php

use App\Http\Controllers\Admin\AdminController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\LeaderboardController;
use App\Http\Controllers\Student\ClassroomController as StudentClassroomController;
use App\Http\Controllers\Student\CompetitionController as StudentCompetitionController;
use App\Http\Controllers\Student\TaskController as StudentTaskController;
use App\Http\Controllers\SubmissionController;
use App\Http\Controllers\Teacher\ClassroomController as TeacherClassroomController;
use App\Http\Controllers\Teacher\CompetitionController as TeacherCompetitionController;
use App\Http\Controllers\Teacher\TaskController as TeacherTaskController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function (Request $request) {
    if (! $request->user()) {
        return redirect()->route('login');
    }

    if ($request->user()->isAdmin()) {
        return redirect()->route('admin.dashboard');
    }

    return $request->user()->isTeacher()
        ? redirect()->route('teacher.tasks.index')
        : redirect()->route('tasks.index');
})->name('home');

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login']);
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register']);
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    // Student & Shared Problem Workspace
    Route::get('/tasks', [StudentTaskController::class, 'index'])->name('tasks.index');
    Route::post('/tasks/unlock', [StudentTaskController::class, 'unlock'])
        ->middleware('throttle:codes')
        ->name('tasks.unlock');
    Route::get('/tasks/{task:slug}/stats', [StudentTaskController::class, 'stats'])->name('tasks.stats');
    Route::get('/tasks/{task:slug}', [StudentTaskController::class, 'show'])->name('tasks.show');

    // Global Top Performers Leaderboard
    Route::get('/leaderboard', [LeaderboardController::class, 'index'])->name('leaderboard.index');

    // Student Classes (Google Classroom style)
    Route::get('/classes', [StudentClassroomController::class, 'index'])->name('classes.index');
    Route::post('/classes/join', [StudentClassroomController::class, 'join'])
        ->middleware('throttle:codes')
        ->name('classes.join');
    Route::get('/classes/{classroom}', [StudentClassroomController::class, 'show'])->name('classes.show');
    Route::delete('/classes/{classroom}/leave', [StudentClassroomController::class, 'leave'])->name('classes.leave');

    // Competitions / Contests
    Route::get('/competitions', [StudentCompetitionController::class, 'index'])->name('competitions.index');
    Route::post('/competitions/join', [StudentCompetitionController::class, 'joinByCode'])
        ->middleware('throttle:codes')
        ->name('competitions.join-code');
    Route::get('/competitions/{competition:slug}', [StudentCompetitionController::class, 'show'])
        ->name('competitions.show');
    Route::post('/competitions/{competition:slug}/join', [StudentCompetitionController::class, 'join'])
        ->name('competitions.join');
    Route::get('/competitions/{competition:slug}/leaderboard', [StudentCompetitionController::class, 'leaderboard'])
        ->name('competitions.leaderboard');
    Route::get('/competitions/{competition:slug}/tasks/{task:slug}', [StudentCompetitionController::class, 'showTask'])
        ->name('competitions.tasks.show');
    Route::post('/competitions/{competition:slug}/tasks/{task:slug}/run', [StudentCompetitionController::class, 'runTask'])
        ->middleware('throttle:submissions')
        ->name('competitions.tasks.run');
    Route::post('/competitions/{competition:slug}/tasks/{task:slug}/submit', [StudentCompetitionController::class, 'submitTask'])
        ->middleware('throttle:submissions')
        ->name('competitions.tasks.submit');

    // Run & Submit Code (rate limited)
    Route::post('/tasks/{task:slug}/run', [SubmissionController::class, 'run'])
        ->middleware('throttle:submissions')
        ->name('tasks.run');
    Route::post('/tasks/{task:slug}/submit', [SubmissionController::class, 'submit'])
        ->middleware('throttle:submissions')
        ->name('tasks.submit');
    Route::get('/submissions/{submission}', [SubmissionController::class, 'show'])
        ->name('submissions.show');

    // Teacher Management Workspace
    Route::middleware('teacher')->prefix('teacher')->name('teacher.')->group(function () {
        // Teacher Classes
        Route::get('/classes', [TeacherClassroomController::class, 'index'])->name('classes.index');
        Route::post('/classes', [TeacherClassroomController::class, 'store'])->name('classes.store');
        Route::get('/classes/{classroom}', [TeacherClassroomController::class, 'show'])->name('classes.show');
        Route::put('/classes/{classroom}', [TeacherClassroomController::class, 'update'])->name('classes.update');
        Route::delete('/classes/{classroom}', [TeacherClassroomController::class, 'destroy'])->name('classes.destroy');
        Route::post('/classes/{classroom}/regenerate-code', [TeacherClassroomController::class, 'regenerateCode'])
            ->name('classes.regenerate-code');
        Route::delete('/classes/{classroom}/students/{student}', [TeacherClassroomController::class, 'removeStudent'])
            ->name('classes.students.remove');

        // Teacher Tasks
        Route::get('/tasks', [TeacherTaskController::class, 'index'])->name('tasks.index');
        Route::get('/tasks/create', [TeacherTaskController::class, 'create'])->name('tasks.create');
        Route::post('/tasks', [TeacherTaskController::class, 'store'])->name('tasks.store');
        Route::get('/tasks/{task:slug}/edit', [TeacherTaskController::class, 'edit'])->name('tasks.edit');
        Route::put('/tasks/{task:slug}', [TeacherTaskController::class, 'update'])->name('tasks.update');
        Route::post('/tasks/{task:slug}/regenerate-code', [TeacherTaskController::class, 'regenerateAccessCode'])
            ->name('tasks.regenerate-code');
        Route::post('/tasks/{task:slug}/task-of-the-day', [TeacherTaskController::class, 'toggleTaskOfTheDay'])
            ->name('tasks.task-of-the-day');
        Route::delete('/tasks/{task:slug}', [TeacherTaskController::class, 'destroy'])->name('tasks.destroy');

        Route::post('/tasks/{task:slug}/test-cases', [TeacherTaskController::class, 'storeTestCase'])
            ->name('tasks.test-cases.store');
        Route::put('/tasks/{task:slug}/test-cases/{testCase}', [TeacherTaskController::class, 'updateTestCase'])
            ->name('tasks.test-cases.update');
        Route::delete('/tasks/{task:slug}/test-cases/{testCase}', [TeacherTaskController::class, 'destroyTestCase'])
            ->name('tasks.test-cases.destroy');
        Route::post('/tasks/{task:slug}/test-cases/import', [TeacherTaskController::class, 'importTestCases'])
            ->name('tasks.test-cases.import');
        Route::post('/tasks/{task:slug}/test-cases/import-zip', [TeacherTaskController::class, 'importTestCasesZip'])
            ->name('tasks.test-cases.import-zip');
        Route::post('/tasks/{task:slug}/test-cases/import-structured', [TeacherTaskController::class, 'importTestCasesStructured'])
            ->name('tasks.test-cases.import-structured');
        Route::post('/tasks/{task:slug}/test-cases/generate', [TeacherTaskController::class, 'generateTestCases'])
            ->middleware('throttle:submissions')
            ->name('tasks.test-cases.generate');

        Route::get('/tasks/{task:slug}/submissions', [TeacherTaskController::class, 'submissions'])
            ->name('tasks.submissions');
        Route::get('/tasks/{task:slug}/grades/export', [TeacherTaskController::class, 'exportGrades'])
            ->name('tasks.grades.export');

        // Teacher Competitions
        Route::get('/competitions', [TeacherCompetitionController::class, 'index'])->name('competitions.index');
        Route::get('/competitions/create', [TeacherCompetitionController::class, 'create'])->name('competitions.create');
        Route::post('/competitions', [TeacherCompetitionController::class, 'store'])->name('competitions.store');
        Route::get('/competitions/{competition:slug}/edit', [TeacherCompetitionController::class, 'edit'])
            ->name('competitions.edit');
        Route::put('/competitions/{competition:slug}', [TeacherCompetitionController::class, 'update'])
            ->name('competitions.update');
        Route::delete('/competitions/{competition:slug}', [TeacherCompetitionController::class, 'destroy'])
            ->name('competitions.destroy');
        Route::post('/competitions/{competition:slug}/regenerate-code', [TeacherCompetitionController::class, 'regenerateCode'])
            ->name('competitions.regenerate-code');
        Route::post('/competitions/{competition:slug}/tasks', [TeacherCompetitionController::class, 'attachTask'])
            ->name('competitions.tasks.attach');
        Route::put('/competitions/{competition:slug}/tasks/{task:slug}', [TeacherCompetitionController::class, 'updateTask'])
            ->name('competitions.tasks.update');
        Route::delete('/competitions/{competition:slug}/tasks/{task:slug}', [TeacherCompetitionController::class, 'detachTask'])
            ->name('competitions.tasks.detach');
        Route::get('/competitions/{competition:slug}/leaderboard', [TeacherCompetitionController::class, 'leaderboard'])
            ->name('competitions.leaderboard');
        Route::get('/competitions/{competition:slug}/export', [TeacherCompetitionController::class, 'export'])
            ->name('competitions.export');
    });

    // System Administrator Panel
    Route::middleware('admin')->prefix('admin')->name('admin.')->group(function () {
        Route::get('/', [AdminController::class, 'index'])->name('dashboard');
        Route::post('/users', [AdminController::class, 'storeUser'])->name('users.store');
        Route::put('/users/{user}', [AdminController::class, 'updateUser'])->name('users.update');
        Route::delete('/users/{user}', [AdminController::class, 'destroyUser'])->name('users.destroy');
        Route::post('/teacher-requests/{user}/approve', [AdminController::class, 'approveTeacherRequest'])
            ->name('teacher-requests.approve');
        Route::post('/teacher-requests/{user}/reject', [AdminController::class, 'rejectTeacherRequest'])
            ->name('teacher-requests.reject');
        Route::post('/invite-tokens', [AdminController::class, 'storeInviteToken'])->name('invite-tokens.store');
        Route::post('/invite-tokens/{token}/toggle', [AdminController::class, 'toggleInviteToken'])
            ->name('invite-tokens.toggle');
        Route::delete('/invite-tokens/{token}', [AdminController::class, 'destroyInviteToken'])
            ->name('invite-tokens.destroy');
        Route::post('/languages/sync', [AdminController::class, 'syncLanguages'])->name('languages.sync');
        Route::post('/languages/{language}/toggle', [AdminController::class, 'toggleLanguage'])->name('languages.toggle');
    });
});
