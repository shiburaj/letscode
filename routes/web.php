<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Student\TaskController as StudentTaskController;
use App\Http\Controllers\SubmissionController;
use App\Http\Controllers\Teacher\TaskController as TeacherTaskController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function (Request $request) {
    if (! $request->user()) {
        return redirect()->route('login');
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
    Route::get('/tasks/{task:slug}', [StudentTaskController::class, 'show'])->name('tasks.show');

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
        Route::get('/tasks', [TeacherTaskController::class, 'index'])->name('tasks.index');
        Route::get('/tasks/create', [TeacherTaskController::class, 'create'])->name('tasks.create');
        Route::post('/tasks', [TeacherTaskController::class, 'store'])->name('tasks.store');
        Route::get('/tasks/{task:slug}/edit', [TeacherTaskController::class, 'edit'])->name('tasks.edit');
        Route::put('/tasks/{task:slug}', [TeacherTaskController::class, 'update'])->name('tasks.update');
        Route::delete('/tasks/{task:slug}', [TeacherTaskController::class, 'destroy'])->name('tasks.destroy');

        Route::post('/tasks/{task:slug}/test-cases', [TeacherTaskController::class, 'storeTestCase'])
            ->name('tasks.test-cases.store');
        Route::put('/tasks/{task:slug}/test-cases/{testCase}', [TeacherTaskController::class, 'updateTestCase'])
            ->name('tasks.test-cases.update');
        Route::delete('/tasks/{task:slug}/test-cases/{testCase}', [TeacherTaskController::class, 'destroyTestCase'])
            ->name('tasks.test-cases.destroy');
        Route::post('/tasks/{task:slug}/test-cases/import', [TeacherTaskController::class, 'importTestCases'])
            ->name('tasks.test-cases.import');

        Route::get('/tasks/{task:slug}/submissions', [TeacherTaskController::class, 'submissions'])
            ->name('tasks.submissions');
        Route::get('/tasks/{task:slug}/grades/export', [TeacherTaskController::class, 'exportGrades'])
            ->name('tasks.grades.export');
    });
});
