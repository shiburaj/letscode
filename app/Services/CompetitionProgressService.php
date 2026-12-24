<?php

namespace App\Services;

use App\Models\Competition;
use App\Models\CompetitionTaskProgress;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Collection;

class CompetitionProgressService
{
    public function markTaskOpened(Competition $competition, int $taskId, User $user): CompetitionTaskProgress
    {
        $progress = CompetitionTaskProgress::firstOrCreate(
            [
                'competition_id' => $competition->id,
                'task_id' => $taskId,
                'user_id' => $user->id,
            ],
            [
                'started_at' => $competition->isLive() ? now() : null,
            ]
        );

        if ($progress->started_at === null && $competition->isLive()) {
            $progress->update(['started_at' => now()]);
        }

        // Auto-enroll non-organizer viewers once they open a live public competition task
        if (
            $competition->isLive()
            && $user->id !== $competition->teacher_id
            && ! $user->isAdmin()
        ) {
            $competition->participants()->syncWithoutDetaching([
                $user->id => ['joined_at' => now()],
            ]);
        }

        return $progress;
    }

    public function recordSubmission(Submission $submission): void
    {
        if (
            ! $submission->competition_id
            || $submission->mode !== Submission::MODE_SUBMIT
            || $submission->status !== Submission::STATUS_GRADED
        ) {
            return;
        }

        $competition = $submission->competition ?? Competition::find($submission->competition_id);
        if (! $competition) {
            return;
        }

        $submittedAt = $submission->submitted_at ?? $submission->created_at ?? now();

        $progress = CompetitionTaskProgress::firstOrCreate(
            [
                'competition_id' => $competition->id,
                'task_id' => $submission->task_id,
                'user_id' => $submission->user_id,
            ],
            [
                'started_at' => $competition->starts_at && $submittedAt->gte($competition->starts_at)
                    ? $competition->starts_at
                    : $submittedAt,
            ]
        );

        $pivotTask = $competition->tasks()->where('tasks.id', $submission->task_id)->first();
        $pointsOverride = $pivotTask?->pivot?->points_override;

        $effectiveMaxScore = $pointsOverride !== null
            ? (int) $pointsOverride
            : (int) $submission->max_score;

        $effectiveScore = (int) $submission->score;
        if ($pointsOverride !== null && $submission->max_score > 0) {
            $effectiveScore = (int) round(($submission->score / $submission->max_score) * $pointsOverride);
        } elseif ($pointsOverride !== null && $submission->verdict === 'Accepted') {
            $effectiveScore = (int) $pointsOverride;
        }

        $isAccepted = $submission->verdict === 'Accepted'
            || ($submission->total_count > 0 && $submission->passed_count >= $submission->total_count);

        $wasAlreadySolved = $progress->is_solved;

        $progress->attempts_count += 1;
        if ($progress->first_submitted_at === null) {
            $progress->first_submitted_at = $submittedAt;
        }

        if ($effectiveMaxScore > $progress->max_score) {
            $progress->max_score = $effectiveMaxScore;
        }

        if ($effectiveScore > $progress->best_score) {
            $progress->best_score = $effectiveScore;
        }

        if (! $wasAlreadySolved) {
            if ($isAccepted) {
                $progress->is_solved = true;
                $progress->completed_at = $submittedAt;
                $progress->best_score = max($progress->best_score, $effectiveMaxScore);

                $contestStart = $competition->starts_at ?? $submittedAt;
                $progress->time_taken_seconds = max(0, (int) $contestStart->diffInSeconds($submittedAt, false));

                $taskStart = $progress->started_at ?? $contestStart;
                $progress->task_elapsed_seconds = max(0, (int) $taskStart->diffInSeconds($submittedAt, false));
            } else {
                $progress->wrong_attempts_count += 1;
            }
        }

        $progress->save();
    }

    /**
     * Build the ranked leaderboard for a competition.
     *
     * @return array<int, array<string, mixed>>
     */
    public function buildLeaderboard(Competition $competition, bool $includeFrozen = false): array
    {
        $competition->loadMissing([
            'tasks' => fn ($q) => $q->withSum('testCases as max_points', 'points'),
            'participants:id,name,email',
        ]);

        $tasks = $competition->tasks;
        $freezeAt = (! $includeFrozen && $competition->isFrozen())
            ? $competition->freezeStartsAt()
            : null;

        $progressQuery = CompetitionTaskProgress::query()
            ->where('competition_id', $competition->id)
            ->with('user:id,name,email');

        // If leaderboard is frozen for participants, compute snapshot strictly before freezeAt
        if ($freezeAt !== null) {
            return $this->buildFrozenLeaderboard($competition, $tasks, $freezeAt);
        }

        $progressRows = $progressQuery->get()->groupBy('user_id');

        $participantIds = $competition->participants->pluck('id')->all();
        $userMap = [];

        foreach ($competition->participants as $participant) {
            $userMap[$participant->id] = [
                'id' => $participant->id,
                'name' => $participant->name,
                'email' => $participant->email,
            ];
        }

        foreach ($progressRows as $userId => $rows) {
            if (! isset($userMap[$userId]) && $userId !== $competition->teacher_id) {
                $u = $rows->first()->user;
                if ($u) {
                    $userMap[$userId] = [
                        'id' => $u->id,
                        'name' => $u->name,
                        'email' => $u->email,
                    ];
                }
            }
        }

        $penaltySecondsPerWrong = max(0, (int) $competition->penalty_minutes) * 60;
        $standings = [];

        foreach ($userMap as $userId => $userInfo) {
            $userRows = ($progressRows->get($userId) ?? collect())->keyBy('task_id');
            $totalScore = 0;
            $solvedCount = 0;
            $totalTimeSeconds = 0;
            $totalTaskElapsedSeconds = 0;
            $totalPenaltySeconds = 0;
            $totalAttempts = 0;
            $taskCells = [];

            foreach ($tasks as $task) {
                /** @var CompetitionTaskProgress|null $row */
                $row = $userRows->get($task->id);
                $maxPoints = $task->pivot->points_override !== null
                    ? (int) $task->pivot->points_override
                    : (int) ($task->max_points ?? 0);

                if (! $row) {
                    $taskCells[$task->id] = [
                        'task_id' => $task->id,
                        'label' => $task->pivot->label,
                        'is_solved' => false,
                        'score' => 0,
                        'max_score' => $maxPoints,
                        'attempts' => 0,
                        'wrong_attempts' => 0,
                        'time_taken_seconds' => null,
                        'task_elapsed_seconds' => null,
                        'penalty_seconds' => 0,
                    ];
                    continue;
                }

                $totalScore += $row->best_score;
                $totalAttempts += $row->attempts_count;
                $cellPenalty = 0;

                if ($row->is_solved) {
                    $solvedCount++;
                    $timeSec = (int) ($row->time_taken_seconds ?? 0);
                    $elapsedSec = (int) ($row->task_elapsed_seconds ?? $timeSec);
                    $cellPenalty = $row->wrong_attempts_count * $penaltySecondsPerWrong;

                    $totalTimeSeconds += $timeSec;
                    $totalTaskElapsedSeconds += $elapsedSec;
                    $totalPenaltySeconds += ($timeSec + $cellPenalty);
                }

                $taskCells[$task->id] = [
                    'task_id' => $task->id,
                    'label' => $task->pivot->label,
                    'is_solved' => $row->is_solved,
                    'score' => $row->best_score,
                    'max_score' => $maxPoints > 0 ? $maxPoints : $row->max_score,
                    'attempts' => $row->attempts_count,
                    'wrong_attempts' => $row->wrong_attempts_count,
                    'time_taken_seconds' => $row->time_taken_seconds,
                    'task_elapsed_seconds' => $row->task_elapsed_seconds,
                    'penalty_seconds' => $cellPenalty,
                ];
            }

            $standings[] = [
                'user_id' => $userInfo['id'],
                'name' => $userInfo['name'],
                'email' => $userInfo['email'],
                'is_registered' => in_array($userInfo['id'], $participantIds, true),
                'solved_count' => $solvedCount,
                'total_score' => $totalScore,
                'total_time_seconds' => $totalTimeSeconds,
                'total_task_elapsed_seconds' => $totalTaskElapsedSeconds,
                'total_penalty_seconds' => $totalPenaltySeconds,
                'total_attempts' => $totalAttempts,
                'tasks' => array_values($taskCells),
            ];
        }

        return $this->sortAndRank($standings, $competition->scoring_mode);
    }

    /**
     * Compute leaderboard snapshot strictly before freezeAt using raw graded submissions.
     *
     * @param  Collection<int, \App\Models\Task>  $tasks
     * @return array<int, array<string, mixed>>
     */
    protected function buildFrozenLeaderboard(Competition $competition, Collection $tasks, $freezeAt): array
    {
        $submissions = Submission::query()
            ->where('competition_id', $competition->id)
            ->where('mode', Submission::MODE_SUBMIT)
            ->where('status', Submission::STATUS_GRADED)
            ->where('submitted_at', '<', $freezeAt)
            ->with('user:id,name,email')
            ->orderBy('submitted_at')
            ->orderBy('id')
            ->get()
            ->groupBy('user_id');

        $penaltySecondsPerWrong = max(0, (int) $competition->penalty_minutes) * 60;
        $userMap = [];
        foreach ($competition->participants as $participant) {
            $userMap[$participant->id] = [
                'id' => $participant->id,
                'name' => $participant->name,
                'email' => $participant->email,
            ];
        }

        $standings = [];
        foreach ($userMap as $userId => $userInfo) {
            $userSubs = ($submissions->get($userId) ?? collect())->groupBy('task_id');
            $totalScore = 0;
            $solvedCount = 0;
            $totalTimeSeconds = 0;
            $totalPenaltySeconds = 0;
            $totalAttempts = 0;
            $taskCells = [];

            foreach ($tasks as $task) {
                $subs = $userSubs->get($task->id) ?? collect();
                $pointsOverride = $task->pivot->points_override;
                $maxPoints = $pointsOverride !== null
                    ? (int) $pointsOverride
                    : (int) ($task->max_points ?? 0);

                $bestScore = 0;
                $attempts = 0;
                $wrongBeforeAc = 0;
                $isSolved = false;
                $timeSec = null;

                foreach ($subs as $sub) {
                    $attempts++;
                    $eff = $pointsOverride !== null && $sub->max_score > 0
                        ? (int) round(($sub->score / $sub->max_score) * $pointsOverride)
                        : (int) $sub->score;
                    $bestScore = max($bestScore, $eff);

                    $ok = $sub->verdict === 'Accepted'
                        || ($sub->total_count > 0 && $sub->passed_count >= $sub->total_count);

                    if (! $isSolved) {
                        if ($ok) {
                            $isSolved = true;
                            $bestScore = max($bestScore, $maxPoints);
                            $timeSec = max(0, (int) $competition->starts_at->diffInSeconds($sub->submitted_at, false));
                        } else {
                            $wrongBeforeAc++;
                        }
                    }
                }

                $totalScore += $bestScore;
                $totalAttempts += $attempts;
                $cellPenalty = 0;
                if ($isSolved) {
                    $solvedCount++;
                    $cellPenalty = $wrongBeforeAc * $penaltySecondsPerWrong;
                    $totalTimeSeconds += (int) $timeSec;
                    $totalPenaltySeconds += ((int) $timeSec + $cellPenalty);
                }

                $taskCells[] = [
                    'task_id' => $task->id,
                    'label' => $task->pivot->label,
                    'is_solved' => $isSolved,
                    'score' => $bestScore,
                    'max_score' => $maxPoints,
                    'attempts' => $attempts,
                    'wrong_attempts' => $wrongBeforeAc,
                    'time_taken_seconds' => $timeSec,
                    'task_elapsed_seconds' => null,
                    'penalty_seconds' => $cellPenalty,
                ];
            }

            $standings[] = [
                'user_id' => $userInfo['id'],
                'name' => $userInfo['name'],
                'email' => $userInfo['email'],
                'is_registered' => true,
                'solved_count' => $solvedCount,
                'total_score' => $totalScore,
                'total_time_seconds' => $totalTimeSeconds,
                'total_task_elapsed_seconds' => 0,
                'total_penalty_seconds' => $totalPenaltySeconds,
                'total_attempts' => $totalAttempts,
                'tasks' => $taskCells,
            ];
        }

        return $this->sortAndRank($standings, $competition->scoring_mode);
    }

    /**
     * @param  array<int, array<string, mixed>>  $standings
     * @return array<int, array<string, mixed>>
     */
    protected function sortAndRank(array $standings, string $scoringMode): array
    {
        usort($standings, function (array $a, array $b) use ($scoringMode): int {
            if ($scoringMode === Competition::SCORING_ICPC) {
                if ($a['solved_count'] !== $b['solved_count']) {
                    return $b['solved_count'] <=> $a['solved_count'];
                }
                if ($a['total_penalty_seconds'] !== $b['total_penalty_seconds']) {
                    return $a['total_penalty_seconds'] <=> $b['total_penalty_seconds'];
                }
            } else {
                if ($a['total_score'] !== $b['total_score']) {
                    return $b['total_score'] <=> $a['total_score'];
                }
                if ($a['total_time_seconds'] !== $b['total_time_seconds']) {
                    return $a['total_time_seconds'] <=> $b['total_time_seconds'];
                }
            }

            if ($a['total_attempts'] !== $b['total_attempts']) {
                return $a['total_attempts'] <=> $b['total_attempts'];
            }

            return strcasecmp($a['name'], $b['name']);
        });

        foreach ($standings as $idx => &$row) {
            $row['rank'] = $idx + 1;
        }
        unset($row);

        return $standings;
    }

    public static function formatDuration(?int $seconds): string
    {
        if ($seconds === null) {
            return '—';
        }
        $h = intdiv($seconds, 3600);
        $m = intdiv($seconds % 3600, 60);
        $s = $seconds % 60;

        return sprintf('%02d:%02d:%02d', $h, $m, $s);
    }
}
