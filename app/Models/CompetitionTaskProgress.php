<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'competition_id',
    'task_id',
    'user_id',
    'started_at',
    'first_submitted_at',
    'completed_at',
    'time_taken_seconds',
    'task_elapsed_seconds',
    'best_score',
    'max_score',
    'attempts_count',
    'wrong_attempts_count',
    'is_solved',
])]
class CompetitionTaskProgress extends Model
{
    protected $table = 'competition_task_progress';

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'first_submitted_at' => 'datetime',
            'completed_at' => 'datetime',
            'time_taken_seconds' => 'integer',
            'task_elapsed_seconds' => 'integer',
            'best_score' => 'integer',
            'max_score' => 'integer',
            'attempts_count' => 'integer',
            'wrong_attempts_count' => 'integer',
            'is_solved' => 'boolean',
        ];
    }

    public function competition(): BelongsTo
    {
        return $this->belongsTo(Competition::class);
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
