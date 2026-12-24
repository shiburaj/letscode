<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Competition;
use App\Models\Task;
use App\Services\CompetitionProgressService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CompetitionController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $competitions = Competition::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('teacher_id', $user->id))
            ->with(['teacher:id,name', 'classroom:id,name'])
            ->withCount(['tasks', 'participants'])
            ->latest('starts_at')
            ->get()
            ->map(fn (Competition $c) => [
                'id' => $c->id,
                'title' => $c->title,
                'slug' => $c->slug,
                'visibility' => $c->visibility,
                'join_code' => $c->join_code,
                'scoring_mode' => $c->scoring_mode,
                'status' => $c->status(),
                'is_published' => $c->is_published,
                'starts_at' => $c->starts_at->toIso8601String(),
                'ends_at' => $c->ends_at->toIso8601String(),
                'teacher_name' => $c->teacher?->name,
                'classroom_name' => $c->classroom?->name,
                'tasks_count' => $c->tasks_count,
                'participants_count' => $c->participants_count,
            ]);

        return Inertia::render('Teacher/Competitions/Index', [
            'competitions' => $competitions,
        ]);
    }

    public function create(Request $request): Response
    {
        return Inertia::render('Teacher/Competitions/Form', [
            'competition' => null,
            'classrooms' => $this->availableClassrooms($request->user()),
            'available_tasks' => [],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Competition::class);

        $validated = $this->validateCompetition($request);
        $isPrivate = $validated['visibility'] === Competition::VISIBILITY_PRIVATE;

        $competition = Competition::create([
            'teacher_id' => $request->user()->id,
            'classroom_id' => $validated['classroom_id'] ?? null,
            'title' => $validated['title'],
            'slug' => $this->uniqueSlug($validated['title']),
            'description' => $validated['description'] ?? null,
            'visibility' => $validated['visibility'],
            'join_code' => $isPrivate ? Competition::generateUniqueJoinCode() : null,
            'scoring_mode' => $validated['scoring_mode'],
            'penalty_minutes' => (int) ($validated['penalty_minutes'] ?? 20),
            'freeze_leaderboard_minutes' => ! empty($validated['freeze_leaderboard_minutes'])
                ? (int) $validated['freeze_leaderboard_minutes']
                : null,
            'starts_at' => $validated['starts_at'],
            'ends_at' => $validated['ends_at'],
            'is_published' => (bool) ($validated['is_published'] ?? false),
        ]);

        return redirect()
            ->route('teacher.competitions.edit', $competition)
            ->with('success', 'Competition created! Now add tasks and configure their labels/points.');
    }

    public function edit(Request $request, Competition $competition): Response
    {
        Gate::authorize('update', $competition);

        $user = $request->user();
        $competition->load([
            'tasks' => fn ($q) => $q->withCount('testCases')->withSum('testCases as max_points', 'points'),
        ]);

        $attachedIds = $competition->tasks->pluck('id')->all();

        $availableTasks = Task::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('teacher_id', $user->id))
            ->when($attachedIds !== [], fn ($q) => $q->whereNotIn('id', $attachedIds))
            ->withCount('testCases')
            ->withSum('testCases as max_points', 'points')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Task $t) => [
                'id' => $t->id,
                'title' => $t->title,
                'slug' => $t->slug,
                'difficulty' => $t->difficulty,
                'test_cases_count' => $t->test_cases_count,
                'max_points' => (int) ($t->max_points ?? 0),
            ]);

        return Inertia::render('Teacher/Competitions/Form', [
            'competition' => [
                'id' => $competition->id,
                'classroom_id' => $competition->classroom_id,
                'title' => $competition->title,
                'slug' => $competition->slug,
                'description' => $competition->description ?? '',
                'visibility' => $competition->visibility,
                'join_code' => $competition->join_code,
                'scoring_mode' => $competition->scoring_mode,
                'penalty_minutes' => $competition->penalty_minutes,
                'freeze_leaderboard_minutes' => $competition->freeze_leaderboard_minutes,
                'starts_at' => $competition->starts_at->format('Y-m-d\TH:i'),
                'ends_at' => $competition->ends_at->format('Y-m-d\TH:i'),
                'is_published' => $competition->is_published,
                'status' => $competition->status(),
                'tasks' => $competition->tasks->map(fn (Task $t) => [
                    'id' => $t->id,
                    'title' => $t->title,
                    'slug' => $t->slug,
                    'difficulty' => $t->difficulty,
                    'label' => $t->pivot->label,
                    'points_override' => $t->pivot->points_override,
                    'sort_order' => $t->pivot->sort_order,
                    'test_cases_count' => $t->test_cases_count,
                    'default_max_points' => (int) ($t->max_points ?? 0),
                ])->values(),
            ],
            'classrooms' => $this->availableClassrooms($user),
            'available_tasks' => $availableTasks,
        ]);
    }

    public function update(Request $request, Competition $competition): RedirectResponse
    {
        Gate::authorize('update', $competition);

        $validated = $this->validateCompetition($request);
        $isPrivate = $validated['visibility'] === Competition::VISIBILITY_PRIVATE;

        $joinCode = $competition->join_code;
        if ($isPrivate && ! $joinCode) {
            $joinCode = Competition::generateUniqueJoinCode();
        } elseif (! $isPrivate) {
            $joinCode = null;
        }

        $competition->update([
            'classroom_id' => $validated['classroom_id'] ?? null,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'visibility' => $validated['visibility'],
            'join_code' => $joinCode,
            'scoring_mode' => $validated['scoring_mode'],
            'penalty_minutes' => (int) ($validated['penalty_minutes'] ?? 20),
            'freeze_leaderboard_minutes' => ! empty($validated['freeze_leaderboard_minutes'])
                ? (int) $validated['freeze_leaderboard_minutes']
                : null,
            'starts_at' => $validated['starts_at'],
            'ends_at' => $validated['ends_at'],
            'is_published' => (bool) ($validated['is_published'] ?? false),
        ]);

        return back()->with('success', 'Competition updated.');
    }

    public function destroy(Competition $competition): RedirectResponse
    {
        Gate::authorize('delete', $competition);

        $competition->delete();

        return redirect()
            ->route('teacher.competitions.index')
            ->with('success', 'Competition deleted. Underlying tasks were preserved.');
    }

    public function regenerateCode(Competition $competition): RedirectResponse
    {
        Gate::authorize('update', $competition);

        $code = Competition::generateUniqueJoinCode();
        $competition->update([
            'visibility' => Competition::VISIBILITY_PRIVATE,
            'join_code' => $code,
        ]);

        return back()->with('success', "Generated new competition join code: {$code}");
    }

    public function attachTask(Request $request, Competition $competition): RedirectResponse
    {
        Gate::authorize('update', $competition);

        $user = $request->user();

        $validated = $request->validate([
            'task_id' => [
                'required',
                'integer',
                Rule::exists('tasks', 'id')->when(
                    ! $user->isAdmin(),
                    fn ($rule) => $rule->where('teacher_id', $user->id)
                ),
            ],
            'label' => ['nullable', 'string', 'max:10'],
            'points_override' => ['nullable', 'integer', 'min:0', 'max:10000'],
        ]);

        $count = $competition->tasks()->count();
        $label = strtoupper(trim((string) ($validated['label'] ?? ''))) ?: Competition::labelForIndex($count);

        $competition->tasks()->syncWithoutDetaching([
            $validated['task_id'] => [
                'label' => $label,
                'points_override' => ! empty($validated['points_override']) || ($validated['points_override'] ?? null) === 0
                    ? (int) $validated['points_override']
                    : null,
                'sort_order' => $count + 1,
            ],
        ]);

        return back()->with('success', "Task added as Problem {$label}.");
    }

    public function updateTask(Request $request, Competition $competition, Task $task): RedirectResponse
    {
        Gate::authorize('update', $competition);

        $validated = $request->validate([
            'label' => ['required', 'string', 'max:10'],
            'points_override' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'sort_order' => ['required', 'integer', 'min:0', 'max:1000'],
        ]);

        $competition->tasks()->updateExistingPivot($task->id, [
            'label' => strtoupper(trim($validated['label'])),
            'points_override' => array_key_exists('points_override', $validated) && $validated['points_override'] !== null && $validated['points_override'] !== ''
                ? (int) $validated['points_override']
                : null,
            'sort_order' => (int) $validated['sort_order'],
        ]);

        return back()->with('success', 'Competition task settings updated.');
    }

    public function detachTask(Competition $competition, Task $task): RedirectResponse
    {
        Gate::authorize('update', $competition);

        $competition->tasks()->detach($task->id);

        return back()->with('success', 'Task removed from competition.');
    }

    public function leaderboard(
        Competition $competition,
        CompetitionProgressService $progressService
    ): Response {
        Gate::authorize('update', $competition);

        $competition->load([
            'tasks' => fn ($q) => $q->withSum('testCases as max_points', 'points'),
        ]);

        return Inertia::render('Teacher/Competitions/Leaderboard', [
            'competition' => [
                'id' => $competition->id,
                'title' => $competition->title,
                'slug' => $competition->slug,
                'scoring_mode' => $competition->scoring_mode,
                'penalty_minutes' => $competition->penalty_minutes,
                'status' => $competition->status(),
                'is_frozen' => $competition->isFrozen(),
                'starts_at' => $competition->starts_at->toIso8601String(),
                'ends_at' => $competition->ends_at->toIso8601String(),
                'participants_count' => $competition->participants()->count(),
            ],
            'tasks' => $competition->tasks->map(fn (Task $t) => [
                'id' => $t->id,
                'label' => $t->pivot->label,
                'title' => $t->title,
                'slug' => $t->slug,
                'max_points' => $t->pivot->points_override !== null
                    ? (int) $t->pivot->points_override
                    : (int) ($t->max_points ?? 0),
            ])->values(),
            'leaderboard' => $progressService->buildLeaderboard($competition, includeFrozen: true),
            'server_now' => now()->toIso8601String(),
        ]);
    }

    public function export(
        Competition $competition,
        CompetitionProgressService $progressService
    ): StreamedResponse {
        Gate::authorize('update', $competition);

        $competition->load([
            'tasks' => fn ($q) => $q->withSum('testCases as max_points', 'points'),
        ]);
        $standings = $progressService->buildLeaderboard($competition, includeFrozen: true);
        $filename = Str::slug($competition->title).'-leaderboard.csv';

        return response()->streamDownload(function () use ($competition, $standings): void {
            $out = fopen('php://output', 'w');

            $header = [
                'Rank',
                'Name',
                'Email',
                'Solved',
                'Total Score',
                'Contest Time (HH:MM:SS)',
                'Task Solve Time (HH:MM:SS)',
                'Penalty Time (HH:MM:SS)',
                'Total Attempts',
            ];

            foreach ($competition->tasks as $t) {
                $lbl = $t->pivot->label;
                $header[] = "{$lbl} Score";
                $header[] = "{$lbl} Contest Time";
                $header[] = "{$lbl} Task Time";
                $header[] = "{$lbl} Attempts";
            }

            fputcsv($out, $header);

            foreach ($standings as $row) {
                $line = [
                    $row['rank'],
                    $row['name'],
                    $row['email'],
                    $row['solved_count'],
                    $row['total_score'],
                    CompetitionProgressService::formatDuration($row['total_time_seconds']),
                    CompetitionProgressService::formatDuration($row['total_task_elapsed_seconds']),
                    CompetitionProgressService::formatDuration($row['total_penalty_seconds']),
                    $row['total_attempts'],
                ];

                foreach ($row['tasks'] as $cell) {
                    $line[] = $cell['score'];
                    $line[] = CompetitionProgressService::formatDuration($cell['time_taken_seconds']);
                    $line[] = CompetitionProgressService::formatDuration($cell['task_elapsed_seconds']);
                    $line[] = $cell['attempts'];
                }

                fputcsv($out, $line);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    protected function availableClassrooms($user)
    {
        return Classroom::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('teacher_id', $user->id))
            ->orderBy('name')
            ->get(['id', 'name', 'section']);
    }

    /**
     * @return array<string, mixed>
     */
    protected function validateCompetition(Request $request): array
    {
        $user = $request->user();

        return $request->validate([
            'classroom_id' => [
                'nullable',
                'integer',
                Rule::exists('classrooms', 'id')->when(
                    ! $user->isAdmin(),
                    fn ($rule) => $rule->where('teacher_id', $user->id)
                ),
            ],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:100000'],
            'visibility' => ['required', Rule::in([Competition::VISIBILITY_PUBLIC, Competition::VISIBILITY_PRIVATE])],
            'scoring_mode' => ['required', Rule::in([Competition::SCORING_POINTS, Competition::SCORING_ICPC])],
            'penalty_minutes' => ['nullable', 'integer', 'min:0', 'max:120'],
            'freeze_leaderboard_minutes' => ['nullable', 'integer', 'min:0', 'max:600'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'is_published' => ['boolean'],
        ]);
    }

    protected function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'competition';
        $slug = $base;
        $counter = 2;

        while (Competition::where('slug', $slug)->exists()) {
            $slug = "{$base}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
