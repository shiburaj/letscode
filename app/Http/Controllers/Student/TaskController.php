<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Submission;
use App\Models\Task;
use App\Support\SubmissionFormatter;
use App\Support\TaskStats;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $search = trim((string) $request->string('search'));
        $difficulty = (string) $request->string('difficulty');

        $query = Task::query()
            ->accessibleTo($user)
            ->with(['teacher:id,name', 'classroom:id,name', 'languages:id,name,monaco_language'])
            ->withCount('testCases')
            ->withSum('testCases as max_points', 'points')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where('title', 'like', "%{$search}%");
        }

        if (in_array($difficulty, ['easy', 'medium', 'hard'], true)) {
            $query->where('difficulty', $difficulty);
        }

        $tasks = $query->get();

        $taskOfTheDay = Task::query()
            ->accessibleTo($user)
            ->where('is_task_of_the_day', true)
            ->with(['teacher:id,name', 'classroom:id,name', 'languages:id,name,monaco_language'])
            ->withCount('testCases')
            ->withSum('testCases as max_points', 'points')
            ->latest('task_of_the_day_at')
            ->first();

        $allTaskIds = $tasks->pluck('id');
        if ($taskOfTheDay && ! $allTaskIds->contains($taskOfTheDay->id)) {
            $allTaskIds->push($taskOfTheDay->id);
        }

        $statsByTask = TaskStats::forTasks($allTaskIds);

        $userSubmissions = Submission::query()
            ->where('user_id', $user->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->whereIn('task_id', $allTaskIds)
            ->get()
            ->groupBy('task_id');

        $formatTask = function (Task $task, bool $includeExcerpt = false) use ($userSubmissions, $statsByTask) {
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

            $data = [
                'id' => $task->id,
                'title' => $task->title,
                'slug' => $task->slug,
                'difficulty' => $task->difficulty,
                'visibility' => $task->visibility,
                'is_published' => $task->is_published,
                'is_task_of_the_day' => $task->is_task_of_the_day,
                'task_of_the_day_at' => $task->task_of_the_day_at?->toIso8601String(),
                'classroom_id' => $task->classroom_id,
                'classroom_name' => $task->classroom?->name,
                'teacher_name' => $task->teacher?->name,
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
                'languages' => $task->languages->map(fn ($l) => [
                    'id' => $l->id,
                    'name' => $l->name,
                ]),
            ];

            if ($includeExcerpt) {
                $plain = preg_replace('/[#>*_`~]+/', '', (string) $task->description) ?? '';
                $plain = preg_replace('/\s+/', ' ', $plain) ?? '';
                $data['excerpt'] = Str::limit(trim($plain), 210);
            }

            return $data;
        };

        return Inertia::render('Student/Tasks/Index', [
            'tasks' => $tasks->map(fn (Task $task) => $formatTask($task)),
            'task_of_the_day' => $taskOfTheDay ? $formatTask($taskOfTheDay, true) : null,
            'filters' => [
                'search' => $search,
                'difficulty' => $difficulty,
            ],
        ]);
    }

    public function unlock(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'digits:6'],
        ]);

        $task = Task::query()
            ->where('is_published', true)
            ->where('visibility', Task::VISIBILITY_PRIVATE)
            ->where('access_code', $validated['code'])
            ->first();

        if (! $task) {
            return back()->withErrors([
                'code' => 'Invalid or unavailable 6-digit task access code.',
            ]);
        }

        $task->unlockedByUsers()->syncWithoutDetaching([
            $request->user()->id => ['unlocked_at' => now()],
        ]);

        return redirect()
            ->route('tasks.show', $task)
            ->with('success', "Unlocked private task: {$task->title}");
    }

    public function show(Request $request, Task $task): Response
    {
        Gate::authorize('view', $task);

        $user = $request->user();

        $task->load([
            'teacher:id,name',
            'classroom:id,name',
            'languages',
            'sampleTestCases',
        ]);

        $recentSubmissions = Submission::query()
            ->where('task_id', $task->id)
            ->where('user_id', $user->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->with(['language', 'results.testCase', 'task'])
            ->latest('id')
            ->limit(15)
            ->get()
            ->map(fn (Submission $sub) => SubmissionFormatter::format($sub, $user, true));

        $latestAttempt = $recentSubmissions->first();

        return Inertia::render('Student/Tasks/Show', [
            'task' => [
                'id' => $task->id,
                'title' => $task->title,
                'slug' => $task->slug,
                'description' => $task->description,
                'difficulty' => $task->difficulty,
                'visibility' => $task->visibility,
                'classroom_name' => $task->classroom?->name,
                'time_limit_sec' => $task->time_limit_sec,
                'memory_limit_kb' => $task->memory_limit_kb,
                'is_published' => $task->is_published,
                'due_at' => $task->due_at?->toIso8601String(),
                'teacher_name' => $task->teacher?->name,
                'languages' => $task->languages->map(fn ($lang) => [
                    'id' => $lang->id,
                    'judge0_id' => $lang->judge0_id,
                    'name' => $lang->name,
                    'monaco_language' => $lang->monaco_language ?? 'plaintext',
                    'starter_code' => $lang->pivot->starter_code ?: ($lang->default_template ?? ''),
                ]),
                'sample_test_cases' => $task->sampleTestCases->values()->map(fn ($tc, $idx) => [
                    'id' => $tc->id,
                    'case_number' => $idx + 1,
                    'stdin' => $tc->stdin ?? '',
                    'expected_output' => $tc->expected_output,
                    'points' => $tc->points,
                ]),
                'total_test_cases' => $task->testCases()->count(),
                'max_points' => (int) $task->testCases()->sum('points'),
            ],
            'submissions' => $recentSubmissions,
            'task_stats' => TaskStats::detailedForTask($task, $user),
            'initial_code' => $latestAttempt['source_code'] ?? null,
            'initial_language_id' => $latestAttempt['language_id'] ?? null,
        ]);
    }

    public function stats(Request $request, Task $task): Response
    {
        Gate::authorize('view', $task);

        $user = $request->user();
        $task->load(['teacher:id,name', 'classroom:id,name', 'languages:id,name']);

        return Inertia::render('Student/Tasks/Stats', [
            'task' => [
                'id' => $task->id,
                'title' => $task->title,
                'slug' => $task->slug,
                'difficulty' => $task->difficulty,
                'visibility' => $task->visibility,
                'is_published' => $task->is_published,
                'is_task_of_the_day' => $task->is_task_of_the_day,
                'classroom_id' => $task->classroom_id,
                'classroom_name' => $task->classroom?->name,
                'teacher_name' => $task->teacher?->name,
                'time_limit_sec' => $task->time_limit_sec,
                'memory_limit_kb' => $task->memory_limit_kb,
                'due_at' => $task->due_at?->toIso8601String(),
                'total_test_cases' => $task->testCases()->count(),
                'max_points' => (int) $task->testCases()->sum('points'),
                'languages' => $task->languages->map(fn ($l) => [
                    'id' => $l->id,
                    'name' => $l->name,
                ]),
            ],
            'stats' => TaskStats::detailedForTask($task, $user),
        ]);
    }
}
