<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Submission;
use App\Models\Task;
use App\Support\LeaderboardBuilder;
use App\Support\TaskStats;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ClassroomController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $classrooms = $user->enrolledClassrooms()
            ->with('teacher:id,name')
            ->withCount([
                'students',
                'tasks as public_tasks_count' => fn ($q) => $q
                    ->where('is_published', true)
                    ->where('visibility', Task::VISIBILITY_PUBLIC),
            ])
            ->orderByDesc('classroom_user.joined_at')
            ->get()
            ->map(fn (Classroom $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'section' => $c->section,
                'description' => $c->description,
                'teacher_name' => $c->teacher?->name,
                'students_count' => $c->students_count,
                'tasks_count' => $c->public_tasks_count,
                'joined_at' => $c->pivot->joined_at,
            ]);

        return Inertia::render('Student/Classes/Index', [
            'classrooms' => $classrooms,
        ]);
    }

    public function join(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'join_code' => ['required', 'string', 'max:12'],
        ]);

        $code = strtoupper(trim($validated['join_code']));
        $classroom = Classroom::where('join_code', $code)->first();

        if (! $classroom) {
            return back()->withErrors([
                'join_code' => 'No class found with that code.',
            ]);
        }

        $classroom->students()->syncWithoutDetaching([
            $request->user()->id => ['joined_at' => now()],
        ]);

        return redirect()
            ->route('classes.show', $classroom)
            ->with('success', "Joined class: {$classroom->name}");
    }

    public function show(Request $request, Classroom $classroom): Response
    {
        Gate::authorize('view', $classroom);

        $user = $request->user();
        $classroom->load('teacher:id,name');

        // Show published tasks for this class that are public, OR private tasks already unlocked by this user
        $tasks = $classroom->tasks()
            ->where('is_published', true)
            ->where(function ($q) use ($user, $classroom) {
                $q->where('visibility', Task::VISIBILITY_PUBLIC)
                    ->orWhereHas('unlockedByUsers', fn ($uq) => $uq->where('users.id', $user->id))
                    ->when($user->isTeacher() && $classroom->teacher_id === $user->id, fn ($tq) => $tq->orWhereNotNull('id'));
            })
            ->with('languages:id,name')
            ->withCount('testCases')
            ->withSum('testCases as max_points', 'points')
            ->get();

        $taskIds = $tasks->pluck('id');
        $statsByTask = TaskStats::forTasks($taskIds);

        $userSubmissions = Submission::query()
            ->where('user_id', $user->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->whereIn('task_id', $taskIds)
            ->get()
            ->groupBy('task_id');

        $taskItems = $tasks->map(function (Task $task) use ($userSubmissions, $statsByTask) {
            $subs = $userSubmissions->get($task->id, collect());
            $best = $subs->sortByDesc('score')->first();
            $maxPoints = (int) ($task->max_points ?? 0);
            $hasAccepted = $subs->contains('verdict', 'Accepted');
            $stats = $statsByTask[$task->id] ?? TaskStats::empty();

            $progressStatus = 'todo';
            if ($hasAccepted || ($maxPoints > 0 && $best && $best->score >= $maxPoints)) {
                $progressStatus = 'solved';
            } elseif ($subs->isNotEmpty()) {
                $progressStatus = 'attempted';
            }

            return [
                'id' => $task->id,
                'title' => $task->title,
                'slug' => $task->slug,
                'difficulty' => $task->difficulty,
                'is_task_of_the_day' => $task->is_task_of_the_day,
                'visibility' => $task->visibility,
                'due_at' => $task->due_at?->toIso8601String(),
                'test_cases_count' => $task->test_cases_count,
                'max_points' => $maxPoints,
                'best_score' => $best?->score,
                'attempts_count' => $subs->count(),
                'progress_status' => $progressStatus,
                'solved_by' => $stats['solved_by'],
                'attempted_by' => $stats['attempted_by'],
                'total_submissions' => $stats['submissions_count'],
                'acceptance_rate' => $stats['acceptance_rate'],
                'languages' => $task->languages->map(fn ($l) => ['id' => $l->id, 'name' => $l->name]),
            ];
        });

        $period = LeaderboardBuilder::normalizePeriod((string) $request->string('period'));
        $leaderboard = LeaderboardBuilder::forClassroom($classroom, $period, $user);

        return Inertia::render('Student/Classes/Show', [
            'classroom' => [
                'id' => $classroom->id,
                'name' => $classroom->name,
                'section' => $classroom->section,
                'description' => $classroom->description,
                'teacher_name' => $classroom->teacher?->name,
                'students_count' => $classroom->students()->count(),
            ],
            'tasks' => $taskItems,
            'leaderboard' => [
                ...$leaderboard,
                'period' => $period,
            ],
        ]);
    }

    public function leave(Request $request, Classroom $classroom): RedirectResponse
    {
        $classroom->students()->detach($request->user()->id);

        return redirect()
            ->route('classes.index')
            ->with('success', "Left class: {$classroom->name}");
    }
}
