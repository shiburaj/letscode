<?php

namespace App\Support;

use App\Models\Classroom;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class LeaderboardBuilder
{
    public const PERIODS = ['all', 'month', 'week'];

    public static function normalizePeriod(?string $period): string
    {
        return in_array($period, self::PERIODS, true) ? $period : 'all';
    }

    /**
     * Global top performers across all published tasks (students only, anonymized emails).
     *
     * @return array{performers: array<int, array<string, mixed>>, summary: array<string, int>, my_standing: ?array<string, mixed>}
     */
    public static function global(string $period = 'all', ?User $viewer = null): array
    {
        $period = self::normalizePeriod($period);
        $since = self::periodStart($period);

        $taskQuery = Task::query()
            ->where('is_published', true)
            ->withSum('testCases as max_points', 'points');

        $tasks = $taskQuery->get(['id']);
        $taskIds = $tasks->pluck('id')->all();
        $totalTasks = count($taskIds);
        $totalMaxPoints = (int) $tasks->sum(fn (Task $t) => (int) ($t->max_points ?? 0));

        $submissions = $taskIds === []
            ? collect()
            : Submission::query()
                ->where('mode', Submission::MODE_SUBMIT)
                ->whereIn('task_id', $taskIds)
                ->whereHas('user', fn ($q) => $q->where('role', User::ROLE_STUDENT))
                ->when($since !== null, fn ($q) => $q->whereRaw('COALESCE(submitted_at, created_at) >= ?', [$since]))
                ->with('user:id,name,role')
                ->get(['id', 'task_id', 'user_id', 'verdict', 'score', 'max_score', 'max_time_ms', 'submitted_at', 'created_at']);

        $performers = self::rankSubmissions($submissions, includeZeroUsers: collect());

        $summary = [
            'active_students' => count($performers),
            'total_tasks' => $totalTasks,
            'max_possible_points' => $totalMaxPoints,
            'total_submissions' => $submissions->count(),
            'total_accepted' => $submissions->where('verdict', 'Accepted')->count(),
            'total_solves' => (int) collect($performers)->sum('tasks_solved'),
        ];

        $myStanding = $viewer
            ? collect($performers)->firstWhere('user_id', $viewer->id)
            : null;

        return [
            'performers' => $performers,
            'summary' => $summary,
            'my_standing' => $myStanding,
        ];
    }

    /**
     * Classroom-scoped top performers across published tasks belonging to the class.
     *
     * @return array{performers: array<int, array<string, mixed>>, summary: array<string, int>, my_standing: ?array<string, mixed>}
     */
    public static function forClassroom(Classroom $classroom, string $period = 'all', ?User $viewer = null): array
    {
        $period = self::normalizePeriod($period);
        $since = self::periodStart($period);

        $tasks = $classroom->tasks()
            ->where('is_published', true)
            ->withSum('testCases as max_points', 'points')
            ->get(['id']);

        $taskIds = $tasks->pluck('id')->all();
        $totalTasks = count($taskIds);
        $totalMaxPoints = (int) $tasks->sum(fn (Task $t) => (int) ($t->max_points ?? 0));

        $enrolledStudents = $classroom->students()
            ->where('users.role', User::ROLE_STUDENT)
            ->orderBy('users.name')
            ->get(['users.id', 'users.name']);

        $enrolledIds = $enrolledStudents->pluck('id')->all();

        $submissions = ($taskIds === [] || $enrolledIds === [])
            ? collect()
            : Submission::query()
                ->where('mode', Submission::MODE_SUBMIT)
                ->whereIn('task_id', $taskIds)
                ->whereIn('user_id', $enrolledIds)
                ->when($since !== null, fn ($q) => $q->whereRaw('COALESCE(submitted_at, created_at) >= ?', [$since]))
                ->with('user:id,name,role')
                ->get(['id', 'task_id', 'user_id', 'verdict', 'score', 'max_score', 'max_time_ms', 'submitted_at', 'created_at']);

        $performers = self::rankSubmissions($submissions, includeZeroUsers: $enrolledStudents);

        $summary = [
            'active_students' => collect($performers)->where('total_submissions', '>', 0)->count(),
            'enrolled_students' => $enrolledStudents->count(),
            'total_tasks' => $totalTasks,
            'max_possible_points' => $totalMaxPoints,
            'total_submissions' => $submissions->count(),
            'total_accepted' => $submissions->where('verdict', 'Accepted')->count(),
            'total_solves' => (int) collect($performers)->sum('tasks_solved'),
        ];

        $myStanding = $viewer
            ? collect($performers)->firstWhere('user_id', $viewer->id)
            : null;

        return [
            'performers' => $performers,
            'summary' => $summary,
            'my_standing' => $myStanding,
        ];
    }

    protected static function periodStart(string $period): ?Carbon
    {
        return match ($period) {
            'week' => now()->subDays(7),
            'month' => now()->subDays(30),
            default => null,
        };
    }

    /**
     * @param  Collection<int, Submission>  $submissions
     * @param  Collection<int, User>  $includeZeroUsers
     * @return array<int, array<string, mixed>>
     */
    protected static function rankSubmissions(Collection $submissions, Collection $includeZeroUsers): array
    {
        $rows = [];

        foreach ($submissions->groupBy('user_id') as $userId => $userSubs) {
            $first = $userSubs->first();
            $name = $first->user?->name ?? 'Unknown';

            $totalSubmissions = $userSubs->count();
            $acceptedSubs = $userSubs->where('verdict', 'Accepted');
            $acceptedCount = $acceptedSubs->count();
            $acceptanceRate = $totalSubmissions > 0
                ? (int) round(($acceptedCount / $totalSubmissions) * 100)
                : null;

            $byTask = $userSubs->groupBy('task_id');
            $tasksAttempted = $byTask->count();
            $tasksSolved = 0;
            $totalPoints = 0;

            foreach ($byTask as $taskSubs) {
                $bestScore = (int) $taskSubs->max('score');
                $totalPoints += $bestScore;
                if ($taskSubs->contains('verdict', 'Accepted')) {
                    $tasksSolved++;
                }
            }

            $acceptedTimes = $acceptedSubs->pluck('max_time_ms')->filter(fn ($v) => $v !== null);
            $avgTimeMs = $acceptedTimes->isNotEmpty()
                ? (int) round($acceptedTimes->avg())
                : null;

            $lastTs = $userSubs
                ->map(fn (Submission $s) => $s->submitted_at ?? $s->created_at)
                ->filter()
                ->sortDesc()
                ->first();

            $rows[(int) $userId] = [
                'user_id' => (int) $userId,
                'name' => $name,
                'tasks_solved' => $tasksSolved,
                'tasks_attempted' => $tasksAttempted,
                'total_points' => $totalPoints,
                'total_submissions' => $totalSubmissions,
                'accepted_submissions' => $acceptedCount,
                'acceptance_rate' => $acceptanceRate,
                'avg_time_ms' => $avgTimeMs,
                'last_active_at' => $lastTs?->toIso8601String(),
                'rank' => null,
            ];
        }

        // Include zero-submission enrolled students for class leaderboards
        foreach ($includeZeroUsers as $student) {
            if (! isset($rows[$student->id])) {
                $rows[$student->id] = [
                    'user_id' => (int) $student->id,
                    'name' => $student->name,
                    'tasks_solved' => 0,
                    'tasks_attempted' => 0,
                    'total_points' => 0,
                    'total_submissions' => 0,
                    'accepted_submissions' => 0,
                    'acceptance_rate' => null,
                    'avg_time_ms' => null,
                    'last_active_at' => null,
                    'rank' => null,
                ];
            }
        }

        usort($rows, function (array $a, array $b): int {
            if ($a['tasks_solved'] !== $b['tasks_solved']) {
                return $b['tasks_solved'] <=> $a['tasks_solved'];
            }
            if ($a['total_points'] !== $b['total_points']) {
                return $b['total_points'] <=> $a['total_points'];
            }
            $aHasSubs = $a['total_submissions'] > 0;
            $bHasSubs = $b['total_submissions'] > 0;
            if ($aHasSubs !== $bHasSubs) {
                return $aHasSubs ? -1 : 1;
            }
            $aAcc = $a['acceptance_rate'] ?? -1;
            $bAcc = $b['acceptance_rate'] ?? -1;
            if ($aAcc !== $bAcc) {
                return $bAcc <=> $aAcc;
            }
            if ($a['total_submissions'] !== $b['total_submissions']) {
                return $a['total_submissions'] <=> $b['total_submissions'];
            }

            return strcasecmp($a['name'], $b['name']);
        });

        $ranked = [];
        $rankCounter = 1;
        foreach ($rows as $row) {
            if ($row['total_submissions'] > 0) {
                $row['rank'] = $rankCounter++;
            } else {
                $row['rank'] = null;
            }
            $ranked[] = $row;
        }

        return $ranked;
    }
}
