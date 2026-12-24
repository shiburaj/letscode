<?php

namespace App\Support;

use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class TaskStats
{
    /**
     * Fetch aggregate submission statistics for the given task IDs in a single query.
     *
     * @param  iterable<int>  $taskIds
     * @return array<int, array{
     *   submissions_count: int,
     *   attempted_by: int,
     *   solved_by: int,
     *   accepted_submissions: int,
     *   acceptance_rate: ?int
     * }>
     */
    public static function forTasks(iterable $taskIds): array
    {
        $ids = $taskIds instanceof Collection
            ? $taskIds->values()->all()
            : array_values(is_array($taskIds) ? $taskIds : iterator_to_array($taskIds));

        if ($ids === []) {
            return [];
        }

        $rows = Submission::query()
            ->where('mode', Submission::MODE_SUBMIT)
            ->whereIn('task_id', $ids)
            ->select([
                'task_id',
                DB::raw('COUNT(*) as submissions_count'),
                DB::raw('COUNT(DISTINCT user_id) as attempted_by'),
                DB::raw("COUNT(DISTINCT CASE WHEN verdict = 'Accepted' THEN user_id ELSE NULL END) as solved_by"),
                DB::raw("SUM(CASE WHEN verdict = 'Accepted' THEN 1 ELSE 0 END) as accepted_submissions"),
            ])
            ->groupBy('task_id')
            ->get();

        $map = [];
        foreach ($rows as $row) {
            $submissionsCount = (int) $row->submissions_count;
            $acceptedCount = (int) $row->accepted_submissions;

            $map[(int) $row->task_id] = [
                'submissions_count' => $submissionsCount,
                'attempted_by' => (int) $row->attempted_by,
                'solved_by' => (int) $row->solved_by,
                'accepted_submissions' => $acceptedCount,
                'acceptance_rate' => $submissionsCount > 0
                    ? (int) round(($acceptedCount / $submissionsCount) * 100)
                    : null,
            ];
        }

        return $map;
    }

    /**
     * @return array{
     *   submissions_count: int,
     *   attempted_by: int,
     *   solved_by: int,
     *   accepted_submissions: int,
     *   acceptance_rate: ?int
     * }
     */
    public static function empty(): array
    {
        return [
            'submissions_count' => 0,
            'attempted_by' => 0,
            'solved_by' => 0,
            'accepted_submissions' => 0,
            'acceptance_rate' => null,
        ];
    }

    /**
     * Build rich, anonymized problem statistics for a single task.
     * Optionally scoped to a specific competition ID.
     *
     * @return array<string, mixed>
     */
    public static function detailedForTask(Task $task, ?User $viewer = null, ?int $competitionId = null): array
    {
        $baseQuery = Submission::query()
            ->where('task_id', $task->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->when($competitionId !== null, fn ($q) => $q->where('competition_id', $competitionId));

        $submissions = $baseQuery
            ->with('language:id,name,monaco_language')
            ->orderBy('id')
            ->get([
                'id',
                'user_id',
                'judge_language_id',
                'status',
                'verdict',
                'score',
                'max_score',
                'max_time_ms',
                'max_memory_kb',
                'submitted_at',
                'created_at',
            ]);

        $totalSubmissions = $submissions->count();
        $attemptedUserIds = $submissions->pluck('user_id')->unique();
        $attemptedBy = $attemptedUserIds->count();

        $acceptedSubs = $submissions->where('verdict', 'Accepted');
        $acceptedCount = $acceptedSubs->count();
        $solvedUserIds = $acceptedSubs->pluck('user_id')->unique();
        $solvedBy = $solvedUserIds->count();

        $acceptanceRate = $totalSubmissions > 0
            ? (int) round(($acceptedCount / $totalSubmissions) * 100)
            : null;
        $solveRate = $attemptedBy > 0
            ? (int) round(($solvedBy / $attemptedBy) * 100)
            : null;

        // Average attempts to first Accepted (for users who solved)
        $attemptsToSolveList = [];
        $bestScoresByUser = [];
        foreach ($submissions->groupBy('user_id') as $userId => $userSubs) {
            $bestScoresByUser[$userId] = (int) $userSubs->max('score');

            $count = 0;
            foreach ($userSubs as $sub) {
                $count++;
                if ($sub->verdict === 'Accepted') {
                    $attemptsToSolveList[] = $count;
                    break;
                }
            }
        }

        $avgAttemptsToSolve = $attemptsToSolveList !== []
            ? round(array_sum($attemptsToSolveList) / count($attemptsToSolveList), 1)
            : null;

        $avgBestScore = $bestScoresByUser !== []
            ? round(array_sum($bestScoresByUser) / count($bestScoresByUser), 1)
            : null;

        // Runtime & memory benchmarks across Accepted submissions
        $acceptedTimes = $acceptedSubs->pluck('max_time_ms')->filter(fn ($v) => $v !== null)->values();
        $acceptedMemories = $acceptedSubs->pluck('max_memory_kb')->filter(fn ($v) => $v !== null)->values();

        $performance = [
            'fastest_time_ms' => $acceptedTimes->isNotEmpty() ? (int) $acceptedTimes->min() : null,
            'avg_time_ms' => $acceptedTimes->isNotEmpty() ? (int) round($acceptedTimes->avg()) : null,
            'min_memory_kb' => $acceptedMemories->isNotEmpty() ? (int) $acceptedMemories->min() : null,
            'avg_memory_kb' => $acceptedMemories->isNotEmpty() ? (int) round($acceptedMemories->avg()) : null,
        ];

        // Verdict breakdown
        $verdictOrder = [
            'Accepted',
            'Wrong Answer',
            'Time Limit Exceeded',
            'Runtime Error',
            'Compilation Error',
            'Memory Limit Exceeded',
        ];

        $verdictBuckets = [];
        foreach ($submissions as $sub) {
            if ($sub->status === Submission::STATUS_QUEUED || $sub->status === Submission::STATUS_RUNNING) {
                $label = 'Pending';
            } elseif ($sub->status === Submission::STATUS_SYSTEM_ERROR) {
                $label = 'System Error';
            } else {
                $raw = trim((string) ($sub->verdict ?? 'Other'));
                $label = $raw !== '' ? $raw : 'Other';
            }
            $verdictBuckets[$label] = ($verdictBuckets[$label] ?? 0) + 1;
        }

        $verdictBreakdown = collect($verdictBuckets)
            ->map(fn (int $count, string $label) => [
                'verdict' => $label,
                'count' => $count,
                'percentage' => $totalSubmissions > 0 ? (int) round(($count / $totalSubmissions) * 100) : 0,
            ])
            ->sortBy(function (array $row) use ($verdictOrder) {
                $idx = array_search($row['verdict'], $verdictOrder, true);

                return $idx === false ? 1000 - $row['count'] : $idx;
            })
            ->values()
            ->all();

        // Language breakdown
        $languageBreakdown = $submissions
            ->groupBy('judge_language_id')
            ->map(function (Collection $langSubs) {
                $first = $langSubs->first();
                $total = $langSubs->count();
                $langAccepted = $langSubs->where('verdict', 'Accepted');
                $accepted = $langAccepted->count();
                $times = $langAccepted->pluck('max_time_ms')->filter(fn ($v) => $v !== null);

                return [
                    'language_id' => (int) $first->judge_language_id,
                    'language_name' => $first->language?->name ?? 'Unknown',
                    'submissions_count' => $total,
                    'accepted_count' => $accepted,
                    'acceptance_rate' => $total > 0 ? (int) round(($accepted / $total) * 100) : 0,
                    'solved_by' => $langAccepted->pluck('user_id')->unique()->count(),
                    'fastest_time_ms' => $times->isNotEmpty() ? (int) $times->min() : null,
                ];
            })
            ->sortByDesc('submissions_count')
            ->values()
            ->all();

        // 14-day activity trend
        $today = Carbon::today();
        $dailyCounts = [];
        for ($i = 13; $i >= 0; $i--) {
            $day = $today->copy()->subDays($i)->toDateString();
            $dailyCounts[$day] = [
                'date' => $day,
                'label' => $today->copy()->subDays($i)->format('M j'),
                'submissions' => 0,
                'accepted' => 0,
            ];
        }

        foreach ($submissions as $sub) {
            $ts = $sub->submitted_at ?? $sub->created_at;
            if (! $ts) {
                continue;
            }
            $day = $ts->toDateString();
            if (isset($dailyCounts[$day])) {
                $dailyCounts[$day]['submissions']++;
                if ($sub->verdict === 'Accepted') {
                    $dailyCounts[$day]['accepted']++;
                }
            }
        }

        // Viewer personal stats
        $maxPoints = (int) $task->testCases()->sum('points');
        $viewerStats = null;
        if ($viewer) {
            $mySubs = $submissions->where('user_id', $viewer->id);
            $myAccepted = $mySubs->where('verdict', 'Accepted');
            $myBestScore = $mySubs->isNotEmpty() ? (int) $mySubs->max('score') : null;
            $myTimes = $myAccepted->pluck('max_time_ms')->filter(fn ($v) => $v !== null);

            $status = 'todo';
            if ($myAccepted->isNotEmpty() || ($maxPoints > 0 && $myBestScore !== null && $myBestScore >= $maxPoints)) {
                $status = 'solved';
            } elseif ($mySubs->isNotEmpty()) {
                $status = 'attempted';
            }

            $viewerStats = [
                'status' => $status,
                'attempts_count' => $mySubs->count(),
                'best_score' => $myBestScore,
                'max_points' => $maxPoints,
                'fastest_time_ms' => $myTimes->isNotEmpty() ? (int) $myTimes->min() : null,
            ];
        }

        return [
            'summary' => [
                'total_submissions' => $totalSubmissions,
                'accepted_submissions' => $acceptedCount,
                'attempted_by' => $attemptedBy,
                'solved_by' => $solvedBy,
                'acceptance_rate' => $acceptanceRate,
                'solve_rate' => $solveRate,
                'avg_attempts_to_solve' => $avgAttemptsToSolve,
                'avg_best_score' => $avgBestScore,
                'max_points' => $maxPoints,
            ],
            'performance' => $performance,
            'verdicts' => $verdictBreakdown,
            'languages' => $languageBreakdown,
            'activity' => array_values($dailyCounts),
            'viewer' => $viewerStats,
            'is_competition_scoped' => $competitionId !== null,
        ];
    }
}
