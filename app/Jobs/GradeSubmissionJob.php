<?php

namespace App\Jobs;

use App\Models\Submission;
use App\Models\SubmissionResult;
use App\Models\TestCase;
use App\Services\CompetitionProgressService;
use App\Services\Judge0Service;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Collection;
use Throwable;

class GradeSubmissionJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 120;

    public function __construct(public readonly int $submissionId)
    {
    }

    public function handle(Judge0Service $judge0): void
    {
        $submission = Submission::with(['task', 'language'])->find($this->submissionId);
        if (! $submission) {
            return;
        }

        $submission->update([
            'status' => Submission::STATUS_RUNNING,
            'error_message' => null,
        ]);

        try {
            $isCustomRun = $submission->mode === Submission::MODE_RUN && $submission->custom_stdin !== null;

            /** @var Collection<int, TestCase> $testCases */
            $testCases = collect();
            if (! $isCustomRun) {
                $query = $submission->task->testCases();
                if ($submission->mode === Submission::MODE_RUN) {
                    $query->where('is_sample', true);
                }
                $testCases = $query->get();

                if ($testCases->isEmpty()) {
                    $submission->update([
                        'status' => Submission::STATUS_SYSTEM_ERROR,
                        'verdict' => 'No Test Cases',
                        'error_message' => 'This task has no test cases configured for this run mode.',
                        'graded_at' => now(),
                    ]);

                    return;
                }
            }

            $batchItems = [];
            $resultMeta = [];

            if ($isCustomRun) {
                $batchItems[] = [
                    'source_code' => $submission->source_code,
                    'language_id' => $submission->language->judge0_id,
                    'stdin' => $submission->custom_stdin,
                    'cpu_time_limit' => $submission->task->time_limit_sec,
                    'memory_limit' => $submission->task->memory_limit_kb,
                ];
                $resultMeta[] = ['test_case_id' => null, 'points' => 0];
            } else {
                foreach ($testCases as $testCase) {
                    $batchItems[] = [
                        'source_code' => $submission->source_code,
                        'language_id' => $submission->language->judge0_id,
                        'stdin' => $testCase->stdin ?? '',
                        'expected_output' => $testCase->expected_output,
                        'cpu_time_limit' => $submission->task->time_limit_sec,
                        'memory_limit' => $submission->task->memory_limit_kb,
                    ];
                    $resultMeta[] = ['test_case_id' => $testCase->id, 'points' => $testCase->points];
                }
            }

            $tokens = $judge0->createBatchSubmissions($batchItems);

            $submission->results()->delete();
            $resultRows = [];
            foreach ($tokens as $index => $token) {
                $resultRows[$token] = SubmissionResult::create([
                    'submission_id' => $submission->id,
                    'test_case_id' => $resultMeta[$index]['test_case_id'],
                    'judge0_token' => $token,
                    'passed' => false,
                ]);
            }

            $pendingTokens = $tokens;
            $resolvedResults = [];
            $maxAttempts = max(1, (int) config('judge0.max_poll_attempts', 60));
            $pollIntervalUs = max(100, (int) config('judge0.poll_interval_ms', 500)) * 1000;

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

                    $resolvedResults[$token] = $item;
                }

                $pendingTokens = $stillPending;
            }

            $score = 0;
            $maxScore = 0;
            $passedCount = 0;
            $totalCount = count($tokens);
            $maxTimeMs = 0;
            $maxMemoryKb = 0;
            $firstFailureVerdict = null;
            $firstSystemMessage = null;

            foreach ($tokens as $index => $token) {
                $row = $resultRows[$token];
                $item = $resolvedResults[$token] ?? null;
                $points = $resultMeta[$index]['points'];
                $maxScore += $points;

                if ($item === null) {
                    $row->update([
                        'judge0_status_id' => null,
                        'status_description' => 'Evaluation Timed Out',
                        'passed' => false,
                    ]);
                    $firstFailureVerdict ??= 'Evaluation Timed Out';
                    continue;
                }

                $statusId = $item['status_id'];
                $passed = $statusId === Judge0Service::STATUS_ACCEPTED;

                if ($passed) {
                    $passedCount++;
                    $score += $points;
                } else {
                    $firstFailureVerdict ??= $item['status_description'] ?? 'Failed';
                    if ($statusId === 13 && ! empty($item['message'])) {
                        $firstSystemMessage ??= trim((string) $item['message']);
                    }
                }

                if ($item['time_sec'] !== null) {
                    $maxTimeMs = max($maxTimeMs, (int) round($item['time_sec'] * 1000));
                }
                if ($item['memory_kb'] !== null) {
                    $maxMemoryKb = max($maxMemoryKb, (int) $item['memory_kb']);
                }

                $row->update([
                    'judge0_status_id' => $statusId,
                    'status_description' => $item['status_description'],
                    'stdout' => $item['stdout'],
                    'stderr' => $item['stderr'] ?: ($statusId === 13 ? $item['message'] : null),
                    'compile_output' => $item['compile_output'],
                    'time_sec' => $item['time_sec'],
                    'memory_kb' => $item['memory_kb'],
                    'passed' => $passed,
                ]);
            }

            if ($isCustomRun) {
                $verdict = $firstFailureVerdict ?? 'Executed';
            } elseif ($passedCount === $totalCount) {
                $verdict = 'Accepted';
            } elseif ($passedCount > 0 && $submission->mode === Submission::MODE_SUBMIT) {
                $verdict = 'Partial ('.$passedCount.'/'.$totalCount.')';
            } else {
                $verdict = $firstFailureVerdict ?? 'Wrong Answer';
            }

            $submission->update([
                'status' => Submission::STATUS_GRADED,
                'verdict' => $verdict,
                'score' => $score,
                'max_score' => $maxScore,
                'passed_count' => $passedCount,
                'total_count' => $totalCount,
                'max_time_ms' => $maxTimeMs > 0 ? $maxTimeMs : null,
                'max_memory_kb' => $maxMemoryKb > 0 ? $maxMemoryKb : null,
                'error_message' => $firstSystemMessage ? "Judge0 Internal Error: {$firstSystemMessage}" : null,
                'graded_at' => now(),
            ]);

            if ($submission->competition_id && $submission->mode === Submission::MODE_SUBMIT) {
                app(CompetitionProgressService::class)->recordSubmission($submission->fresh(['competition']));
            }
        } catch (Throwable $e) {
            $submission->update([
                'status' => Submission::STATUS_SYSTEM_ERROR,
                'verdict' => 'System Error',
                'error_message' => $e->getMessage(),
                'graded_at' => now(),
            ]);
        }
    }
}
