<?php

namespace App\Support;

use App\Models\Submission;
use App\Models\User;

class SubmissionFormatter
{
    /**
     * Format a submission with strict hidden test case redaction for non-teacher viewers.
     *
     * @return array<string, mixed>
     */
    public static function format(Submission $submission, User $viewer, bool $includeCode = false): array
    {
        $submission->loadMissing(['language', 'results.testCase', 'task']);

        $canViewHidden = $viewer->isAdmin()
            || ($viewer->isTeacher() && $submission->task?->teacher_id === $viewer->id);

        $results = $submission->results->values()->map(function ($result, int $index) use ($canViewHidden) {
            $testCase = $result->testCase;
            $isCustom = $result->test_case_id === null;
            $isSample = $testCase?->is_sample ?? false;
            $revealDetails = $canViewHidden || $isCustom || $isSample;

            return [
                'id' => $result->id,
                'case_number' => $index + 1,
                'is_custom' => $isCustom,
                'is_sample' => $isSample,
                'points' => $testCase?->points ?? 0,
                'passed' => $result->passed,
                'judge0_status_id' => $result->judge0_status_id,
                'status_description' => $result->status_description,
                'time_sec' => $result->time_sec,
                'memory_kb' => $result->memory_kb,
                'compile_output' => $result->compile_output,
                'stderr' => $revealDetails ? $result->stderr : null,
                'stdin' => $revealDetails ? ($isCustom ? $result->submission?->custom_stdin : $testCase?->stdin) : null,
                'expected_output' => $revealDetails && ! $isCustom ? $testCase?->expected_output : null,
                'stdout' => $revealDetails ? $result->stdout : null,
            ];
        });

        $payload = [
            'id' => $submission->id,
            'task_id' => $submission->task_id,
            'mode' => $submission->mode,
            'status' => $submission->status,
            'verdict' => $submission->verdict,
            'score' => $submission->score,
            'max_score' => $submission->max_score,
            'passed_count' => $submission->passed_count,
            'total_count' => $submission->total_count,
            'max_time_ms' => $submission->max_time_ms,
            'max_memory_kb' => $submission->max_memory_kb,
            'error_message' => $submission->error_message,
            'language_id' => $submission->judge_language_id,
            'language_name' => $submission->language?->name,
            'submitted_at' => $submission->submitted_at?->toIso8601String(),
            'graded_at' => $submission->graded_at?->toIso8601String(),
            'results' => $results,
        ];

        if ($includeCode) {
            $payload['source_code'] = $submission->source_code;
        }

        return $payload;
    }
}
