<?php

namespace App\Http\Controllers;

use App\Jobs\GradeSubmissionJob;
use App\Models\JudgeLanguage;
use App\Models\Submission;
use App\Models\Task;
use App\Support\SubmissionFormatter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SubmissionController extends Controller
{
    public function run(Request $request, Task $task): JsonResponse
    {
        return $this->enqueueSubmission($request, $task, Submission::MODE_RUN);
    }

    public function submit(Request $request, Task $task): JsonResponse
    {
        return $this->enqueueSubmission($request, $task, Submission::MODE_SUBMIT);
    }

    public function show(Request $request, Submission $submission): JsonResponse
    {
        Gate::authorize('view', $submission);

        return response()->json([
            'submission' => SubmissionFormatter::format($submission, $request->user(), true),
        ]);
    }

    protected function enqueueSubmission(Request $request, Task $task, string $mode): JsonResponse
    {
        Gate::authorize('view', $task);

        $validated = $request->validate([
            'judge_language_id' => ['required', 'integer', 'exists:judge_languages,id'],
            'source_code' => ['required', 'string', 'max:100000'],
            'custom_stdin' => ['nullable', 'string', 'max:50000'],
        ]);

        $languageId = (int) $validated['judge_language_id'];
        $user = $request->user();

        $isAllowed = $task->languages()->where('judge_languages.id', $languageId)->exists();
        if (! $isAllowed && ! ($user->isTeacher() && $task->teacher_id === $user->id)) {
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

        $submission = Submission::create([
            'task_id' => $task->id,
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
