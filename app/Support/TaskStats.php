<?php

namespace App\Support;

use App\Models\Submission;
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
}
