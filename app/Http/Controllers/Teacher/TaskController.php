<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Models\TestCase;
use App\Services\Judge0Service;
use App\Support\SubmissionFormatter;
use App\Support\TaskStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use ZipArchive;

class TaskController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $tasks = Task::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('teacher_id', $user->id))
            ->with('classroom:id,name')
            ->withCount('testCases')
            ->withSum('testCases as max_points', 'points')
            ->latest('id')
            ->get();

        $statsByTask = TaskStats::forTasks($tasks->pluck('id'));

        $items = $tasks->map(function (Task $task) use ($statsByTask) {
            $stats = $statsByTask[$task->id] ?? TaskStats::empty();

            return [
                'id' => $task->id,
                'title' => $task->title,
                'slug' => $task->slug,
                'difficulty' => $task->difficulty,
                'is_published' => $task->is_published,
                'is_task_of_the_day' => $task->is_task_of_the_day,
                'task_of_the_day_at' => $task->task_of_the_day_at?->toIso8601String(),
                'visibility' => $task->visibility,
                'access_code' => $task->access_code,
                'classroom_id' => $task->classroom_id,
                'classroom_name' => $task->classroom?->name,
                'due_at' => $task->due_at?->toIso8601String(),
                'test_cases_count' => $task->test_cases_count,
                'submit_count' => $stats['submissions_count'],
                'attempted_by' => $stats['attempted_by'],
                'solved_by' => $stats['solved_by'],
                'acceptance_rate' => $stats['acceptance_rate'],
                'max_points' => (int) ($task->max_points ?? 0),
                'created_at' => $task->created_at?->toIso8601String(),
            ];
        });

        return Inertia::render('Teacher/Tasks/Index', [
            'tasks' => $items,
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

        if (! empty($validated['is_task_of_the_day'])) {
            $task->markAsTaskOfTheDay();
        }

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
                'is_task_of_the_day' => $task->is_task_of_the_day,
                'task_of_the_day_at' => $task->task_of_the_day_at?->toIso8601String(),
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

        if ($request->has('is_task_of_the_day')) {
            if ($request->boolean('is_task_of_the_day')) {
                $task->markAsTaskOfTheDay();
            } elseif ($task->is_task_of_the_day) {
                $task->clearTaskOfTheDay();
            }
        }

        return back()->with('success', 'Task updated successfully.');
    }

    public function toggleTaskOfTheDay(Task $task): RedirectResponse
    {
        Gate::authorize('update', $task);

        if ($task->is_task_of_the_day) {
            $task->clearTaskOfTheDay();

            return back()->with('success', "Removed \"{$task->title}\" as Task of the Day.");
        }

        $task->markAsTaskOfTheDay();

        return back()->with('success', "Marked \"{$task->title}\" as Task of the Day.");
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

    public function importTestCasesZip(Request $request, Task $task): RedirectResponse
    {
        Gate::authorize('update', $task);

        $request->validate([
            'archive' => ['required', 'file', 'mimes:zip', 'max:10240'],
            'points' => ['required', 'integer', 'min:0', 'max:1000'],
            'is_sample' => ['boolean'],
            'auto_detect_sample' => ['boolean'],
        ]);

        if (! class_exists(ZipArchive::class)) {
            return back()->with('error', 'PHP ZipArchive extension is not enabled on the server.');
        }

        $zip = new ZipArchive();
        $openResult = $zip->open($request->file('archive')->getRealPath());
        if ($openResult !== true) {
            return back()->with('error', 'Could not open the uploaded ZIP archive.');
        }

        $maxEntries = 400;
        $maxEntryBytes = 1024 * 1024; // 1 MB per file
        $maxTotalBytes = 10 * 1024 * 1024; // 10 MB total uncompressed
        $totalBytes = 0;
        $pairs = [];

        try {
            $count = min($zip->numFiles, $maxEntries);
            for ($i = 0; $i < $count; $i++) {
                $stat = $zip->statIndex($i);
                if (! $stat) {
                    continue;
                }

                $entryName = str_replace('\\', '/', $stat['name']);

                // Skip directories, macOS metadata, hidden files, and unsafe traversal paths
                if (
                    str_ends_with($entryName, '/')
                    || str_contains($entryName, '__MACOSX/')
                    || str_contains($entryName, '../')
                ) {
                    continue;
                }

                $baseName = basename($entryName);
                if (str_starts_with($baseName, '.')) {
                    continue;
                }

                $ext = strtolower(pathinfo($baseName, PATHINFO_EXTENSION));
                if (! in_array($ext, ['in', 'out', 'ans'], true)) {
                    continue;
                }

                if ($stat['size'] > $maxEntryBytes) {
                    continue;
                }

                $totalBytes += $stat['size'];
                if ($totalBytes > $maxTotalBytes) {
                    break;
                }

                $content = $zip->getFromIndex($i);
                if ($content === false) {
                    continue;
                }

                $dir = trim(dirname($entryName), './');
                $stem = pathinfo($baseName, PATHINFO_FILENAME);
                $pairKey = ($dir !== '' ? $dir.'/' : '').$stem;

                if (! isset($pairs[$pairKey])) {
                    $pairs[$pairKey] = [
                        'path' => $entryName,
                        'stem' => $stem,
                        'dir' => $dir,
                        'in' => null,
                        'out' => null,
                    ];
                }

                if ($ext === 'in') {
                    $pairs[$pairKey]['in'] = $content;
                } elseif ($ext === 'out' || $ext === 'ans') {
                    // Prefer .out if both .out and .ans exist
                    if ($pairs[$pairKey]['out'] === null || $ext === 'out') {
                        $pairs[$pairKey]['out'] = $content;
                    }
                }
            }
        } finally {
            $zip->close();
        }

        uksort($pairs, 'strnatcasecmp');

        $defaultSample = $request->boolean('is_sample');
        $autoDetect = $request->boolean('auto_detect_sample', true);
        $points = $request->integer('points', 10);
        $nextOrder = ((int) $task->testCases()->max('sort_order')) + 1;
        $imported = 0;

        foreach ($pairs as $pair) {
            if ($pair['out'] === null) {
                continue;
            }

            $isSample = $defaultSample;
            if ($autoDetect) {
                $lowerDir = strtolower($pair['dir']);
                $lowerStem = strtolower($pair['stem']);
                if (
                    str_contains($lowerDir, 'sample')
                    || str_starts_with($lowerStem, 'sample')
                ) {
                    $isSample = true;
                } elseif (str_contains($lowerDir, 'hidden') || str_contains($lowerDir, 'secret')) {
                    $isSample = false;
                }
            }

            $task->testCases()->create([
                'stdin' => $pair['in'] ?? '',
                'expected_output' => $pair['out'],
                'is_sample' => $isSample,
                'points' => $points,
                'sort_order' => $nextOrder++,
            ]);
            $imported++;
        }

        if ($imported === 0) {
            return back()->with('error', 'No valid .in / .out (or .ans) pairs found inside the ZIP file.');
        }

        return back()->with('success', "Imported {$imported} test case(s) from ZIP archive.");
    }

    public function importTestCasesStructured(Request $request, Task $task): RedirectResponse
    {
        Gate::authorize('update', $task);

        $validated = $request->validate([
            'format' => ['required', Rule::in(['json', 'csv'])],
            'payload' => ['nullable', 'string', 'max:500000'],
            'file' => ['nullable', 'file', 'max:2048'],
            'points' => ['required', 'integer', 'min:0', 'max:1000'],
            'is_sample' => ['boolean'],
        ]);

        $raw = '';
        if ($request->hasFile('file')) {
            $raw = (string) $request->file('file')->get();
        } elseif (! empty($validated['payload'])) {
            $raw = $validated['payload'];
        }

        if (trim($raw) === '') {
            return back()->with('error', 'Please paste JSON/CSV content or upload a file.');
        }

        // Strip UTF-8 BOM if exported from Excel
        $raw = preg_replace('/^\xEF\xBB\xBF/', '', $raw) ?? $raw;
        $defaultPoints = (int) $validated['points'];
        $defaultSample = $request->boolean('is_sample');
        $rows = [];

        if ($validated['format'] === 'json') {
            $decoded = json_decode($raw, true);
            if (json_last_error() !== JSON_ERROR_NONE || ! is_array($decoded)) {
                return back()->with('error', 'Invalid JSON format: '.json_last_error_msg());
            }

            // Allow wrapper object {"test_cases": [...]}
            if (isset($decoded['test_cases']) && is_array($decoded['test_cases'])) {
                $decoded = $decoded['test_cases'];
            }

            if (! array_is_list($decoded)) {
                return back()->with('error', 'JSON must be an array of test case objects (e.g. [{"stdin": "...", "expected_output": "..."}]).');
            }

            foreach ($decoded as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $stdin = $item['stdin'] ?? $item['input'] ?? '';
                $expected = $item['expected_output'] ?? $item['output'] ?? null;
                if ($expected === null || (string) $expected === '') {
                    continue;
                }

                $isSample = array_key_exists('is_sample', $item)
                    ? filter_var($item['is_sample'], FILTER_VALIDATE_BOOLEAN)
                    : (array_key_exists('sample', $item) ? filter_var($item['sample'], FILTER_VALIDATE_BOOLEAN) : $defaultSample);

                $points = isset($item['points']) && is_numeric($item['points'])
                    ? max(0, min(1000, (int) $item['points']))
                    : $defaultPoints;

                $rows[] = [
                    'stdin' => (string) $stdin,
                    'expected_output' => (string) $expected,
                    'is_sample' => $isSample,
                    'points' => $points,
                ];
            }
        } else {
            // CSV parser supporting quoted multiline fields
            $stream = fopen('php://temp', 'r+');
            fwrite($stream, $raw);
            rewind($stream);

            $parsedRows = [];
            while (($cols = fgetcsv($stream)) !== false) {
                if ($cols === [null] || count($cols) === 0) {
                    continue;
                }
                $parsedRows[] = $cols;
            }
            fclose($stream);

            if ($parsedRows === []) {
                return back()->with('error', 'No rows found in CSV data.');
            }

            // Detect header row
            $firstLower = array_map(fn ($c) => strtolower(trim((string) $c)), $parsedRows[0]);
            $hasHeader = in_array('stdin', $firstLower, true)
                || in_array('input', $firstLower, true)
                || in_array('expected_output', $firstLower, true)
                || in_array('output', $firstLower, true);

            $stdinIdx = 0;
            $expectedIdx = 1;
            $sampleIdx = 2;
            $pointsIdx = 3;

            if ($hasHeader) {
                $stdinIdx = array_search('stdin', $firstLower, true);
                if ($stdinIdx === false) {
                    $stdinIdx = array_search('input', $firstLower, true);
                }
                $expectedIdx = array_search('expected_output', $firstLower, true);
                if ($expectedIdx === false) {
                    $expectedIdx = array_search('output', $firstLower, true);
                }
                $sampleIdx = array_search('is_sample', $firstLower, true);
                if ($sampleIdx === false) {
                    $sampleIdx = array_search('sample', $firstLower, true);
                }
                $pointsIdx = array_search('points', $firstLower, true);

                if ($expectedIdx === false) {
                    return back()->with('error', 'CSV header must include an "expected_output" (or "output") column.');
                }

                array_shift($parsedRows);
            }

            foreach ($parsedRows as $cols) {
                $expected = isset($cols[$expectedIdx]) ? (string) $cols[$expectedIdx] : '';
                if ($expected === '') {
                    continue;
                }

                $stdin = ($stdinIdx !== false && isset($cols[$stdinIdx])) ? (string) $cols[$stdinIdx] : '';
                $isSample = ($sampleIdx !== false && isset($cols[$sampleIdx]) && trim((string) $cols[$sampleIdx]) !== '')
                    ? filter_var(trim((string) $cols[$sampleIdx]), FILTER_VALIDATE_BOOLEAN)
                    : $defaultSample;
                $points = ($pointsIdx !== false && isset($cols[$pointsIdx]) && is_numeric(trim((string) $cols[$pointsIdx])))
                    ? max(0, min(1000, (int) trim((string) $cols[$pointsIdx])))
                    : $defaultPoints;

                $rows[] = [
                    'stdin' => $stdin,
                    'expected_output' => $expected,
                    'is_sample' => $isSample,
                    'points' => $points,
                ];
            }
        }

        if ($rows === []) {
            return back()->with('error', 'No valid test cases found. Each row must include a non-empty expected_output.');
        }

        if (count($rows) > 200) {
            return back()->with('error', 'Please import at most 200 test cases at a time.');
        }

        $nextOrder = ((int) $task->testCases()->max('sort_order')) + 1;
        foreach ($rows as $row) {
            $task->testCases()->create([
                'stdin' => $row['stdin'],
                'expected_output' => $row['expected_output'],
                'is_sample' => $row['is_sample'],
                'points' => $row['points'],
                'sort_order' => $nextOrder++,
            ]);
        }

        $fmt = strtoupper($validated['format']);

        return back()->with('success', "Imported ".count($rows)." test case(s) from {$fmt}.");
    }

    public function generateTestCases(Request $request, Task $task, Judge0Service $judge0): JsonResponse
    {
        Gate::authorize('update', $task);

        $maxBatch = max(1, (int) config('judge0.max_batch_size', 20));

        $validated = $request->validate([
            'judge_language_id' => ['required', 'integer', 'exists:judge_languages,id'],
            'source_code' => ['required', 'string', 'max:100000'],
            'cases' => ['required', 'array', 'min:1', "max:{$maxBatch}"],
            'cases.*.stdin' => ['nullable', 'string', 'max:100000'],
            'cases.*.is_sample' => ['boolean'],
            'cases.*.points' => ['required', 'integer', 'min:0', 'max:1000'],
            'save' => ['boolean'],
        ]);

        $language = JudgeLanguage::findOrFail($validated['judge_language_id']);
        $cases = $validated['cases'];

        $batchItems = [];
        foreach ($cases as $case) {
            $stdin = str_replace(["\r\n", "\r"], "\n", (string) ($case['stdin'] ?? ''));
            $batchItems[] = [
                'source_code' => $validated['source_code'],
                'language_id' => $language->judge0_id,
                'stdin' => $stdin,
                'cpu_time_limit' => $task->time_limit_sec,
                'memory_limit' => $task->memory_limit_kb,
            ];
        }

        try {
            $tokens = $judge0->createBatchSubmissions($batchItems);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Could not reach Judge0 server: '.$e->getMessage(),
            ], 502);
        }

        $pendingTokens = $tokens;
        $resolved = [];
        $maxAttempts = min(50, max(1, (int) config('judge0.max_poll_attempts', 50)));
        $pollIntervalUs = max(100, (int) config('judge0.poll_interval_ms', 500)) * 1000;

        try {
            for ($attempt = 0; $attempt < $maxAttempts && $pendingTokens !== []; $attempt++) {
                if ($attempt > 0) {
                    usleep($pollIntervalUs);
                }

                $fetched = $judge0->getBatchSubmissions($pendingTokens);
                $stillPending = [];

                foreach ($pendingTokens as $token) {
                    $item = $fetched[$token] ?? null;
                    if ($item === null || $judge0->isPendingStatus($item['status_id'])) {
                        $stillPending[] = $token;
                        continue;
                    }
                    $resolved[$token] = $item;
                }

                $pendingTokens = $stillPending;
            }
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Failed while polling Judge0 results: '.$e->getMessage(),
            ], 502);
        }

        $results = [];
        $hasError = false;

        foreach ($tokens as $idx => $token) {
            $item = $resolved[$token] ?? null;
            $input = $batchItems[$idx]['stdin'];
            $isSample = (bool) ($cases[$idx]['is_sample'] ?? false);
            $points = (int) $cases[$idx]['points'];

            if ($item === null) {
                $hasError = true;
                $results[] = [
                    'index' => $idx + 1,
                    'stdin' => $input,
                    'expected_output' => '',
                    'is_sample' => $isSample,
                    'points' => $points,
                    'status_description' => 'Evaluation Timed Out',
                    'time_sec' => null,
                    'memory_kb' => null,
                    'ok' => false,
                    'error' => 'Judge0 did not finish in time.',
                ];
                continue;
            }

            $statusId = $item['status_id'];
            $ok = $statusId === Judge0Service::STATUS_ACCEPTED;
            if (! $ok) {
                $hasError = true;
            }

            $errorDetail = null;
            if (! $ok) {
                $errorDetail = trim((string) ($item['compile_output'] ?: $item['stderr'] ?: $item['message'] ?: $item['status_description']));
            }

            $results[] = [
                'index' => $idx + 1,
                'stdin' => $input,
                'expected_output' => str_replace(["\r\n", "\r"], "\n", (string) ($item['stdout'] ?? '')),
                'is_sample' => $isSample,
                'points' => $points,
                'status_description' => $item['status_description'],
                'time_sec' => $item['time_sec'],
                'memory_kb' => $item['memory_kb'],
                'ok' => $ok,
                'error' => $errorDetail,
            ];
        }

        $savedCount = 0;
        if (! $hasError && $request->boolean('save')) {
            $nextOrder = ((int) $task->testCases()->max('sort_order')) + 1;
            foreach ($results as $row) {
                if ($row['expected_output'] === '') {
                    continue;
                }
                $task->testCases()->create([
                    'stdin' => $row['stdin'],
                    'expected_output' => $row['expected_output'],
                    'is_sample' => $row['is_sample'],
                    'points' => $row['points'],
                    'sort_order' => $nextOrder++,
                ]);
                $savedCount++;
            }
        }

        return response()->json([
            'ok' => ! $hasError,
            'saved_count' => $savedCount,
            'results' => $results,
        ]);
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
            'is_task_of_the_day' => ['boolean'],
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
