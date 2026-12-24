<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Jobs\GradeSubmissionJob;
use App\Models\Competition;
use App\Models\CompetitionTaskProgress;
use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Services\CompetitionProgressService;
use App\Support\SubmissionFormatter;
use App\Support\TaskStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CompetitionController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $competitions = Competition::query()
            ->accessibleTo($user)
            ->with(['teacher:id,name', 'classroom:id,name'])
            ->withCount(['tasks', 'participants'])
            ->orderByDesc('starts_at')
            ->get();

        $joinedIds = $user->competitions()->pluck('competitions.id')->all();

        $items = $competitions->map(fn (Competition $c) => [
            'id' => $c->id,
            'title' => $c->title,
            'slug' => $c->slug,
            'description' => $c->description,
            'visibility' => $c->visibility,
            'scoring_mode' => $c->scoring_mode,
            'status' => $c->status(),
            'starts_at' => $c->starts_at->toIso8601String(),
            'ends_at' => $c->ends_at->toIso8601String(),
            'is_published' => $c->is_published,
            'teacher_name' => $c->teacher?->name,
            'classroom_name' => $c->classroom?->name,
            'tasks_count' => $c->tasks_count,
            'participants_count' => $c->participants_count,
            'has_joined' => in_array($c->id, $joinedIds, true),
        ]);

        return Inertia::render('Student/Competitions/Index', [
            'competitions' => $items,
            'server_now' => now()->toIso8601String(),
        ]);
    }

    public function joinByCode(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'join_code' => ['required', 'string', 'max:12'],
        ]);

        $code = strtoupper(trim($validated['join_code']));
        $competition = Competition::where('join_code', $code)
            ->where('is_published', true)
            ->first();

        if (! $competition) {
            return back()->withErrors([
                'join_code' => 'No published competition found with that code.',
            ]);
        }

        $competition->participants()->syncWithoutDetaching([
            $request->user()->id => ['joined_at' => now()],
        ]);

        return redirect()
            ->route('competitions.show', $competition)
            ->with('success', "Joined competition: {$competition->title}");
    }

    public function join(Request $request, Competition $competition): RedirectResponse
    {
        Gate::authorize('view', $competition);

        $competition->participants()->syncWithoutDetaching([
            $request->user()->id => ['joined_at' => now()],
        ]);

        return back()->with('success', "Registered for {$competition->title}!");
    }

    public function show(
        Request $request,
        Competition $competition,
        CompetitionProgressService $progressService
    ): Response {
        Gate::authorize('view', $competition);

        $user = $request->user();
        $isOrganizer = $user->isAdmin() || ($user->isTeacher() && $competition->teacher_id === $user->id);
        $status = $competition->status();
        $canViewTasks = $isOrganizer || $status !== 'upcoming';

        $competition->load([
            'teacher:id,name',
            'classroom:id,name',
            'tasks' => fn ($q) => $q->withCount('testCases')->withSum('testCases as max_points', 'points'),
        ]);

        $hasJoined = $competition->participants()->where('users.id', $user->id)->exists();

        $myProgress = CompetitionTaskProgress::query()
            ->where('competition_id', $competition->id)
            ->where('user_id', $user->id)
            ->get()
            ->keyBy('task_id');

        $tasks = $canViewTasks
            ? $competition->tasks->map(function (Task $task) use ($myProgress) {
                $prog = $myProgress->get($task->id);
                $maxPoints = $task->pivot->points_override !== null
                    ? (int) $task->pivot->points_override
                    : (int) ($task->max_points ?? 0);

                return [
                    'id' => $task->id,
                    'label' => $task->pivot->label,
                    'title' => $task->title,
                    'slug' => $task->slug,
                    'difficulty' => $task->difficulty,
                    'test_cases_count' => $task->test_cases_count,
                    'max_points' => $maxPoints,
                    'is_solved' => (bool) ($prog?->is_solved ?? false),
                    'best_score' => (int) ($prog?->best_score ?? 0),
                    'attempts_count' => (int) ($prog?->attempts_count ?? 0),
                    'started_at' => $prog?->started_at?->toIso8601String(),
                    'completed_at' => $prog?->completed_at?->toIso8601String(),
                    'time_taken_seconds' => $prog?->time_taken_seconds,
                    'task_elapsed_seconds' => $prog?->task_elapsed_seconds,
                ];
            })->values()
            : collect();

        $leaderboard = $progressService->buildLeaderboard($competition, includeFrozen: $isOrganizer);

        return Inertia::render('Student/Competitions/Show', [
            'competition' => [
                'id' => $competition->id,
                'title' => $competition->title,
                'slug' => $competition->slug,
                'description' => $competition->description,
                'visibility' => $competition->visibility,
                'scoring_mode' => $competition->scoring_mode,
                'penalty_minutes' => $competition->penalty_minutes,
                'freeze_leaderboard_minutes' => $competition->freeze_leaderboard_minutes,
                'is_frozen' => $competition->isFrozen(),
                'status' => $status,
                'starts_at' => $competition->starts_at->toIso8601String(),
                'ends_at' => $competition->ends_at->toIso8601String(),
                'teacher_name' => $competition->teacher?->name,
                'classroom_name' => $competition->classroom?->name,
                'participants_count' => $competition->participants()->count(),
                'tasks_count' => $competition->tasks->count(),
                'has_joined' => $hasJoined,
                'is_organizer' => $isOrganizer,
            ],
            'tasks' => $tasks,
            'leaderboard' => $leaderboard,
            'leaderboard_tasks' => $competition->tasks->map(fn (Task $t) => [
                'id' => $t->id,
                'label' => $t->pivot->label,
                'title' => $t->title,
                'max_points' => $t->pivot->points_override !== null
                    ? (int) $t->pivot->points_override
                    : (int) ($t->max_points ?? 0),
            ])->values(),
            'server_now' => now()->toIso8601String(),
        ]);
    }

    public function leaderboard(
        Request $request,
        Competition $competition,
        CompetitionProgressService $progressService
    ): JsonResponse {
        Gate::authorize('view', $competition);

        $user = $request->user();
        $isOrganizer = $user->isAdmin() || ($user->isTeacher() && $competition->teacher_id === $user->id);

        return response()->json([
            'status' => $competition->status(),
            'is_frozen' => $competition->isFrozen(),
            'server_now' => now()->toIso8601String(),
            'leaderboard' => $progressService->buildLeaderboard($competition, includeFrozen: $isOrganizer),
        ]);
    }

    public function showTask(
        Request $request,
        Competition $competition,
        Task $task,
        CompetitionProgressService $progressService
    ): Response|RedirectResponse {
        Gate::authorize('view', $competition);

        $pivotTask = $competition->tasks()->where('tasks.id', $task->id)->first();
        abort_unless($pivotTask !== null, 404);

        $user = $request->user();
        $isOrganizer = $user->isAdmin() || ($user->isTeacher() && $competition->teacher_id === $user->id);

        if (! $isOrganizer && $competition->isUpcoming()) {
            return redirect()
                ->route('competitions.show', $competition)
                ->with('error', 'This competition has not started yet.');
        }

        $progress = null;
        if (! $isOrganizer) {
            $progress = $progressService->markTaskOpened($competition, $task->id, $user);
        } else {
            $progress = CompetitionTaskProgress::where('competition_id', $competition->id)
                ->where('task_id', $task->id)
                ->where('user_id', $user->id)
                ->first();
        }

        $task->load(['teacher:id,name', 'classroom:id,name', 'languages', 'sampleTestCases']);

        $recentSubmissions = Submission::query()
            ->where('competition_id', $competition->id)
            ->where('task_id', $task->id)
            ->where('user_id', $user->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->with(['language', 'results.testCase', 'task'])
            ->latest('id')
            ->limit(15)
            ->get()
            ->map(fn (Submission $sub) => SubmissionFormatter::format($sub, $user, true));

        $latestAttempt = $recentSubmissions->first();
        $maxPoints = $pivotTask->pivot->points_override !== null
            ? (int) $pivotTask->pivot->points_override
            : (int) $task->testCases()->sum('points');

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
                'due_at' => $competition->ends_at->toIso8601String(),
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
                'max_points' => $maxPoints,
            ],
            'submissions' => $recentSubmissions,
            'task_stats' => ($isOrganizer || ! $competition->isFrozen())
                ? TaskStats::detailedForTask($task, $user, $competition->id)
                : null,
            'initial_code' => $latestAttempt['source_code'] ?? null,
            'initial_language_id' => $latestAttempt['language_id'] ?? null,
            'competition' => [
                'id' => $competition->id,
                'title' => $competition->title,
                'slug' => $competition->slug,
                'label' => $pivotTask->pivot->label,
                'status' => $competition->status(),
                'starts_at' => $competition->starts_at->toIso8601String(),
                'ends_at' => $competition->ends_at->toIso8601String(),
                'server_now' => now()->toIso8601String(),
                'is_organizer' => $isOrganizer,
                'task_started_at' => $progress?->started_at?->toIso8601String(),
                'is_solved' => (bool) ($progress?->is_solved ?? false),
                'time_taken_seconds' => $progress?->time_taken_seconds,
                'task_elapsed_seconds' => $progress?->task_elapsed_seconds,
                'run_url' => "/competitions/{$competition->slug}/tasks/{$task->slug}/run",
                'submit_url' => "/competitions/{$competition->slug}/tasks/{$task->slug}/submit",
            ],
        ]);
    }

    public function runTask(Request $request, Competition $competition, Task $task): JsonResponse
    {
        return $this->enqueueCompetitionSubmission($request, $competition, $task, Submission::MODE_RUN);
    }

    public function submitTask(Request $request, Competition $competition, Task $task): JsonResponse
    {
        return $this->enqueueCompetitionSubmission($request, $competition, $task, Submission::MODE_SUBMIT);
    }

    protected function enqueueCompetitionSubmission(
        Request $request,
        Competition $competition,
        Task $task,
        string $mode
    ): JsonResponse {
        Gate::authorize('view', $competition);

        abort_unless($competition->tasks()->where('tasks.id', $task->id)->exists(), 404);

        $user = $request->user();
        $isOrganizer = $user->isAdmin() || ($user->isTeacher() && $competition->teacher_id === $user->id);

        if (! $isOrganizer) {
            if ($competition->isUpcoming()) {
                return response()->json([
                    'message' => 'This competition has not started yet.',
                ], 422);
            }
            if ($competition->isEnded()) {
                return response()->json([
                    'message' => 'This competition has ended. Submissions are now closed.',
                ], 422);
            }
        }

        $validated = $request->validate([
            'judge_language_id' => ['required', 'integer', 'exists:judge_languages,id'],
            'source_code' => ['required', 'string', 'max:100000'],
            'custom_stdin' => ['nullable', 'string', 'max:50000'],
        ]);

        $languageId = (int) $validated['judge_language_id'];
        $isAllowed = $task->languages()->where('judge_languages.id', $languageId)->exists();
        if (! $isAllowed && ! $isOrganizer) {
            return response()->json([
                'message' => 'The selected programming language is not enabled for this task.',
            ], 422);
        }

        $language = JudgeLanguage::findOrFail($languageId);
        if (! $language->is_active) {
            return response()->json([
                'message' => 'This language is currently disabled.',
            ], 422);
        }

        $customStdin = $mode === Submission::MODE_RUN && array_key_exists('custom_stdin', $validated) && $validated['custom_stdin'] !== null
            ? str_replace(["\r\n", "\r"], "\n", $validated['custom_stdin'])
            : null;

        if (! $isOrganizer) {
            $competition->participants()->syncWithoutDetaching([
                $user->id => ['joined_at' => now()],
            ]);
            app(CompetitionProgressService::class)->markTaskOpened($competition, $task->id, $user);
        }

        $submission = Submission::create([
            'task_id' => $task->id,
            'competition_id' => $competition->id,
            'user_id' => $user->id,
            'judge_language_id' => $language->id,
            'source_code' => $validated['source_code'],
            'mode' => $mode,
            'custom_stdin' => $customStdin,
            'status' => Submission::STATUS_QUEUED,
            'submitted_at' => now(),
        ]);

        GradeSubmissionJob::dispatch($submission->id);

        return response()->json([
            'submission' => SubmissionFormatter::format($submission, $user, false),
        ], 202);
    }
}
