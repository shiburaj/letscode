<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\User;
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

        $classrooms = Classroom::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('teacher_id', $user->id))
            ->withCount(['students', 'tasks'])
            ->latest('id')
            ->get()
            ->map(fn (Classroom $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'section' => $c->section,
                'description' => $c->description,
                'join_code' => $c->join_code,
                'students_count' => $c->students_count,
                'tasks_count' => $c->tasks_count,
                'created_at' => $c->created_at?->toIso8601String(),
            ]);

        return Inertia::render('Teacher/Classes/Index', [
            'classrooms' => $classrooms,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Classroom::class);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'section' => ['nullable', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $classroom = Classroom::create([
            'teacher_id' => $request->user()->id,
            'name' => $validated['name'],
            'section' => $validated['section'] ?? null,
            'description' => $validated['description'] ?? null,
            'join_code' => Classroom::generateUniqueJoinCode(),
        ]);

        return redirect()
            ->route('teacher.classes.show', $classroom)
            ->with('success', "Class \"{$classroom->name}\" created! Share code {$classroom->join_code} with your students.");
    }

    public function show(Request $request, Classroom $classroom): Response
    {
        Gate::authorize('update', $classroom);

        $classroom->load([
            'students:id,name,email',
            'tasks' => fn ($q) => $q->withCount('testCases')->withSum('testCases as max_points', 'points'),
        ]);

        $statsByTask = TaskStats::forTasks($classroom->tasks->pluck('id'));
        $period = LeaderboardBuilder::normalizePeriod((string) $request->string('period'));
        $leaderboard = LeaderboardBuilder::forClassroom($classroom, $period, $request->user());

        return Inertia::render('Teacher/Classes/Show', [
            'classroom' => [
                'id' => $classroom->id,
                'name' => $classroom->name,
                'section' => $classroom->section,
                'description' => $classroom->description,
                'join_code' => $classroom->join_code,
            ],
            'students' => $classroom->students->map(fn (User $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'email' => $s->email,
                'joined_at' => $s->pivot->joined_at,
            ]),
            'tasks' => $classroom->tasks->map(function ($t) use ($statsByTask) {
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
                    'test_cases_count' => $t->test_cases_count,
                    'max_points' => (int) ($t->max_points ?? 0),
                    'submit_count' => $stats['submissions_count'],
                    'attempted_by' => $stats['attempted_by'],
                    'solved_by' => $stats['solved_by'],
                    'acceptance_rate' => $stats['acceptance_rate'],
                ];
            }),
            'leaderboard' => [
                ...$leaderboard,
                'period' => $period,
            ],
        ]);
    }

    public function update(Request $request, Classroom $classroom): RedirectResponse
    {
        Gate::authorize('update', $classroom);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'section' => ['nullable', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $classroom->update($validated);

        return back()->with('success', 'Class details updated.');
    }

    public function destroy(Classroom $classroom): RedirectResponse
    {
        Gate::authorize('delete', $classroom);

        $classroom->delete();

        return redirect()
            ->route('teacher.classes.index')
            ->with('success', 'Class deleted. Assigned tasks were kept as standalone tasks.');
    }

    public function regenerateCode(Classroom $classroom): RedirectResponse
    {
        Gate::authorize('update', $classroom);

        $classroom->update([
            'join_code' => Classroom::generateUniqueJoinCode(),
        ]);

        return back()->with('success', "New class join code: {$classroom->join_code}");
    }

    public function removeStudent(Classroom $classroom, User $student): RedirectResponse
    {
        Gate::authorize('update', $classroom);

        $classroom->students()->detach($student->id);

        return back()->with('success', "Removed {$student->name} from the class.");
    }
}
