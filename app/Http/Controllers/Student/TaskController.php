<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Submission;
use App\Models\Task;
use App\Support\SubmissionFormatter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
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
            ->where('is_published', true)
            ->with(['teacher:id,name', 'languages:id,name,monaco_language'])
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

        $userSubmissions = Submission::query()
            ->where('user_id', $user->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->whereIn('task_id', $tasks->pluck('id'))
            ->get()
            ->groupBy('task_id');

        $items = $tasks->map(function (Task $task) use ($userSubmissions) {
            $subs = $userSubmissions->get($task->id, collect());
            $best = $subs->sortByDesc('score')->first();
            $maxPoints = (int) ($task->max_points ?? 0);
            $hasAccepted = $subs->contains('verdict', 'Accepted');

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
                'teacher_name' => $task->teacher?->name,
                'due_at' => $task->due_at?->toIso8601String(),
                'test_cases_count' => $task->test_cases_count,
                'max_points' => $maxPoints,
                'best_score' => $best?->score,
                'attempts_count' => $subs->count(),
                'progress_status' => $progressStatus,
                'languages' => $task->languages->map(fn ($l) => [
                    'id' => $l->id,
                    'name' => $l->name,
                ]),
            ];
        });

        return Inertia::render('Student/Tasks/Index', [
            'tasks' => $items,
            'filters' => [
                'search' => $search,
                'difficulty' => $difficulty,
            ],
        ]);
    }

    public function show(Request $request, Task $task): Response
    {
        Gate::authorize('view', $task);

        $user = $request->user();

        $task->load([
            'teacher:id,name',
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
            'initial_code' => $latestAttempt['source_code'] ?? null,
            'initial_language_id' => $latestAttempt['language_id'] ?? null,
        ]);
    }
}
