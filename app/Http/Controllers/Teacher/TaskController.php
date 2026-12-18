<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Models\TestCase;
use App\Support\SubmissionFormatter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TaskController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $tasks = Task::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('teacher_id', $user->id))
            ->with('classroom:id,name')
            ->withCount([
                'testCases',
                'submissions as submit_count' => fn ($q) => $q->where('mode', Submission::MODE_SUBMIT),
            ])
            ->withSum('testCases as max_points', 'points')
            ->latest('id')
            ->get()
            ->map(fn (Task $task) => [
                'id' => $task->id,
                'title' => $task->title,
                'slug' => $task->slug,
                'difficulty' => $task->difficulty,
                'is_published' => $task->is_published,
                'visibility' => $task->visibility,
                'access_code' => $task->access_code,
                'classroom_id' => $task->classroom_id,
                'classroom_name' => $task->classroom?->name,
                'due_at' => $task->due_at?->toIso8601String(),
                'test_cases_count' => $task->test_cases_count,
                'submit_count' => $task->submit_count,
                'max_points' => (int) ($task->max_points ?? 0),
                'created_at' => $task->created_at?->toIso8601String(),
            ]);

        return Inertia::render('Teacher/Tasks/Index', [
            'tasks' => $tasks,
        ]);
    }

    public function create(Request $request): Response
    {
        $languages = JudgeLanguage::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'judge0_id', 'name', 'monaco_language', 'default_template']);

        $classrooms = $this->teacherClassrooms($request->user());
        $requestedClassroomId = $request->integer('classroom_id') ?: null;
        if ($requestedClassroomId && ! $classrooms->contains('id', $requestedClassroomId)) {
            $requestedClassroomId = null;
        }

        return Inertia::render('Teacher/Tasks/Form', [
            'task' => null,
            'available_languages' => $languages,
            'classrooms' => $classrooms,
            'default_classroom_id' => $requestedClassroomId,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Task::class);

        $validated = $this->validateTask($request);
        $slug = $this->uniqueSlug($validated['title']);
        $visibility = $validated['visibility'] ?? Task::VISIBILITY_PUBLIC;
        $isPrivate = $visibility === Task::VISIBILITY_PRIVATE;

        $task = Task::create([
            'teacher_id' => $request->user()->id,
            'classroom_id' => $validated['classroom_id'] ?? null,
            'title' => $validated['title'],
            'slug' => $slug,
            'description' => $validated['description'],
            'difficulty' => $validated['difficulty'],
            'time_limit_sec' => $validated['time_limit_sec'],
            'memory_limit_kb' => $validated['memory_limit_kb'],
            'is_published' => $validated['is_published'] ?? false,
            'visibility' => $visibility,
            'access_code' => $isPrivate ? Task::generateUniqueAccessCode() : null,
            'due_at' => $validated['due_at'] ?? null,
        ]);

        $this->syncTaskLanguages($task, $validated['languages']);

        return redirect()
            ->route('teacher.tasks.edit', $task)
            ->with('success', 'Task created! Now add sample and hidden test cases.');
    }

    public function edit(Request $request, Task $task): Response
    {
        Gate::authorize('update', $task);

        $task->load(['languages', 'testCases']);

        $availableLanguages = JudgeLanguage::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'judge0_id', 'name', 'monaco_language', 'default_template']);

        return Inertia::render('Teacher/Tasks/Form', [
            'task' => [
                'id' => $task->id,
                'classroom_id' => $task->classroom_id,
                'title' => $task->title,
                'slug' => $task->slug,
                'description' => $task->description,
                'difficulty' => $task->difficulty,
                'time_limit_sec' => $task->time_limit_sec,
                'memory_limit_kb' => $task->memory_limit_kb,
                'is_published' => $task->is_published,
                'visibility' => $task->visibility,
                'access_code' => $task->access_code,
                'due_at' => $task->due_at?->format('Y-m-d\TH:i'),
                'languages' => $task->languages->map(fn ($lang) => [
                    'id' => $lang->id,
                    'name' => $lang->name,
                    'monaco_language' => $lang->monaco_language ?? 'plaintext',
                    'starter_code' => $lang->pivot->starter_code ?? '',
                ]),
                'test_cases' => $task->testCases->map(fn (TestCase $tc) => [
                    'id' => $tc->id,
                    'stdin' => $tc->stdin ?? '',
                    'expected_output' => $tc->expected_output,
                    'is_sample' => $tc->is_sample,
                    'points' => $tc->points,
                    'sort_order' => $tc->sort_order,
                ]),
            ],
            'available_languages' => $availableLanguages,
            'classrooms' => $this->teacherClassrooms($request->user()),
            'default_classroom_id' => null,
        ]);
    }

    public function update(Request $request, Task $task): RedirectResponse
    {
        Gate::authorize('update', $task);

        $validated = $this->validateTask($request);
        $visibility = $validated['visibility'] ?? $task->visibility ?? Task::VISIBILITY_PUBLIC;
        $isPrivate = $visibility === Task::VISIBILITY_PRIVATE;

        $accessCode = $task->access_code;
        if ($isPrivate && ! $accessCode) {
            $accessCode = Task::generateUniqueAccessCode();
        } elseif (! $isPrivate) {
            $accessCode = null;
        }

        $task->update([
            'classroom_id' => $validated['classroom_id'] ?? null,
            'title' => $validated['title'],
            'description' => $validated['description'],
            'difficulty' => $validated['difficulty'],
            'time_limit_sec' => $validated['time_limit_sec'],
            'memory_limit_kb' => $validated['memory_limit_kb'],
            'is_published' => $validated['is_published'] ?? false,
            'visibility' => $visibility,
            'access_code' => $accessCode,
            'due_at' => $validated['due_at'] ?? null,
        ]);

        $this->syncTaskLanguages($task, $validated['languages']);

        return back()->with('success', 'Task updated successfully.');
    }

    public function regenerateAccessCode(Task $task): RedirectResponse
    {
        Gate::authorize('update', $task);

        $newCode = Task::generateUniqueAccessCode();
        $task->update([
            'visibility' => Task::VISIBILITY_PRIVATE,
            'access_code' => $newCode,
        ]);

        return back()->with('success', "Generated new 6-digit access code: {$newCode}");
    }

    public function destroy(Task $task): RedirectResponse
    {
        Gate::authorize('delete', $task);

        $task->delete();

        return redirect()
            ->route('teacher.tasks.index')
            ->with('success', 'Task deleted.');
    }

    public function storeTestCase(Request $request, Task $task): RedirectResponse
    {
        Gate::authorize('update', $task);

        $validated = $request->validate([
            'stdin' => ['nullable', 'string', 'max:100000'],
            'expected_output' => ['required', 'string', 'max:100000'],
            'is_sample' => ['boolean'],
            'points' => ['required', 'integer', 'min:0', 'max:1000'],
        ]);

        $nextOrder = ((int) $task->testCases()->max('sort_order')) + 1;

        $task->testCases()->create([
            'stdin' => $validated['stdin'] ?? '',
            'expected_output' => $validated['expected_output'],
            'is_sample' => (bool) ($validated['is_sample'] ?? false),
            'points' => (int) $validated['points'],
            'sort_order' => $nextOrder,
        ]);

        return back()->with('success', 'Test case added.');
    }

    public function updateTestCase(Request $request, Task $task, TestCase $testCase): RedirectResponse
    {
        Gate::authorize('update', $task);
        abort_unless($testCase->task_id === $task->id, 404);

        $validated = $request->validate([
            'stdin' => ['nullable', 'string', 'max:100000'],
            'expected_output' => ['required', 'string', 'max:100000'],
            'is_sample' => ['boolean'],
            'points' => ['required', 'integer', 'min:0', 'max:1000'],
        ]);

        $testCase->update([
            'stdin' => $validated['stdin'] ?? '',
            'expected_output' => $validated['expected_output'],
            'is_sample' => (bool) ($validated['is_sample'] ?? false),
            'points' => (int) $validated['points'],
        ]);

        return back()->with('success', 'Test case updated.');
    }

    public function destroyTestCase(Task $task, TestCase $testCase): RedirectResponse
    {
        Gate::authorize('update', $task);
        abort_unless($testCase->task_id === $task->id, 404);

        $testCase->delete();

        return back()->with('success', 'Test case removed.');
    }

    public function importTestCases(Request $request, Task $task): RedirectResponse
    {
        Gate::authorize('update', $task);

        $request->validate([
            'files' => ['required', 'array', 'min:2'],
            'files.*' => ['file', 'max:512'],
            'points' => ['required', 'integer', 'min:0', 'max:1000'],
            'is_sample' => ['boolean'],
        ]);

        $pairs = [];
        foreach ($request->file('files', []) as $file) {
            $name = $file->getClientOriginalName();
            $ext = strtolower($file->getClientOriginalExtension());
            $base = pathinfo($name, PATHINFO_FILENAME);

            if ($ext === 'in') {
                $pairs[$base]['in'] = $file->get();
            } elseif ($ext === 'out' || $ext === 'ans') {
                $pairs[$base]['out'] = $file->get();
            }
        }

        ksort($pairs, SORT_NATURAL);
        $nextOrder = ((int) $task->testCases()->max('sort_order')) + 1;
        $imported = 0;

        foreach ($pairs as $pair) {
            if (! isset($pair['out'])) {
                continue;
            }

            $task->testCases()->create([
                'stdin' => $pair['in'] ?? '',
                'expected_output' => $pair['out'],
                'is_sample' => $request->boolean('is_sample'),
                'points' => $request->integer('points', 10),
                'sort_order' => $nextOrder++,
            ]);
            $imported++;
        }

        if ($imported === 0) {
            return back()->with('error', 'No matching .in / .out (or .ans) pairs found.');
        }

        return back()->with('success', "Imported {$imported} test case(s).");
    }

    public function submissions(Request $request, Task $task): Response
    {
        Gate::authorize('update', $task);

        $viewer = $request->user();

        $submissions = Submission::query()
            ->where('task_id', $task->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->with(['user:id,name,email', 'language', 'results.testCase', 'task'])
            ->latest('id')
            ->get();

        $gradebook = $submissions
            ->groupBy('user_id')
            ->map(function ($studentSubs) {
                $first = $studentSubs->first();
                $best = $studentSubs->sortByDesc('score')->first();

                return [
                    'student_id' => $first->user_id,
                    'student_name' => $first->user?->name ?? 'Unknown',
                    'student_email' => $first->user?->email ?? '',
                    'attempts' => $studentSubs->count(),
                    'best_score' => $best->score,
                    'max_score' => $best->max_score,
                    'best_verdict' => $best->verdict,
                    'last_submitted_at' => $first->submitted_at?->toIso8601String(),
                ];
            })
            ->sortBy('student_name')
            ->values();

        return Inertia::render('Teacher/Tasks/Submissions', [
            'task' => [
                'id' => $task->id,
                'title' => $task->title,
                'slug' => $task->slug,
                'max_points' => (int) $task->testCases()->sum('points'),
            ],
            'gradebook' => $gradebook,
            'submissions' => $submissions->map(fn (Submission $sub) => [
                ...SubmissionFormatter::format($sub, $viewer, true),
                'student_name' => $sub->user?->name,
                'student_email' => $sub->user?->email,
            ]),
        ]);
    }

    public function exportGrades(Task $task): StreamedResponse
    {
        Gate::authorize('update', $task);

        $submissions = Submission::query()
            ->where('task_id', $task->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->with('user:id,name,email')
            ->latest('id')
            ->get()
            ->groupBy('user_id');

        $filename = Str::slug($task->title).'-grades.csv';

        return response()->streamDownload(function () use ($submissions): void {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Student Name', 'Email', 'Attempts', 'Best Score', 'Max Score', 'Best Verdict', 'Last Submitted']);

            foreach ($submissions as $studentSubs) {
                $latest = $studentSubs->first();
                $best = $studentSubs->sortByDesc('score')->first();

                fputcsv($out, [
                    $latest->user?->name ?? 'Unknown',
                    $latest->user?->email ?? '',
                    $studentSubs->count(),
                    $best->score,
                    $best->max_score,
                    $best->verdict ?? '',
                    $latest->submitted_at?->toDateTimeString() ?? '',
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    protected function teacherClassrooms($user)
    {
        return Classroom::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('teacher_id', $user->id))
            ->orderBy('name')
            ->get(['id', 'name', 'section']);
    }

    /**
     * @return array<string, mixed>
     */
    protected function validateTask(Request $request): array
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
            'description' => ['required', 'string', 'max:100000'],
            'difficulty' => ['required', Rule::in(['easy', 'medium', 'hard'])],
            'time_limit_sec' => ['required', 'numeric', 'min:0.5', 'max:15'],
            'memory_limit_kb' => ['required', 'integer', 'min:16000', 'max:512000'],
            'is_published' => ['boolean'],
            'visibility' => ['nullable', Rule::in([Task::VISIBILITY_PUBLIC, Task::VISIBILITY_PRIVATE])],
            'due_at' => ['nullable', 'date'],
            'languages' => ['required', 'array', 'min:1'],
            'languages.*.id' => ['required', 'integer', 'exists:judge_languages,id'],
            'languages.*.starter_code' => ['nullable', 'string', 'max:50000'],
        ]);
    }

    /**
     * @param  array<int, array{id: int, starter_code?: ?string}>  $languages
     */
    protected function syncTaskLanguages(Task $task, array $languages): void
    {
        $syncData = [];
        foreach ($languages as $lang) {
            $syncData[(int) $lang['id']] = [
                'starter_code' => $lang['starter_code'] ?? '',
            ];
        }
        $task->languages()->sync($syncData);
    }

    protected function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'task';
        $slug = $base;
        $counter = 2;

        while (Task::where('slug', $slug)->exists()) {
            $slug = "{$base}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
