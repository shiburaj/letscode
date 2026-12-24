<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'task_id',
    'competition_id',
    'user_id',
    'judge_language_id',
    'source_code',
    'mode',
    'custom_stdin',
    'status',
    'verdict',
    'score',
    'max_score',
    'passed_count',
    'total_count',
    'max_time_ms',
    'max_memory_kb',
    'error_message',
    'submitted_at',
    'graded_at',
])]
class Submission extends Model
{
    public const MODE_RUN = 'run';
    public const MODE_SUBMIT = 'submit';

    public const STATUS_QUEUED = 'queued';
    public const STATUS_RUNNING = 'running';
    public const STATUS_GRADED = 'graded';
    public const STATUS_SYSTEM_ERROR = 'system_error';

    protected function casts(): array
    {
        return [
            'score' => 'integer',
            'max_score' => 'integer',
            'passed_count' => 'integer',
            'total_count' => 'integer',
            'max_time_ms' => 'integer',
            'max_memory_kb' => 'integer',
            'submitted_at' => 'datetime',
            'graded_at' => 'datetime',
        ];
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function competition(): BelongsTo
    {
        return $this->belongsTo(Competition::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function language(): BelongsTo
    {
        return $this->belongsTo(JudgeLanguage::class, 'judge_language_id');
    }

    public function results(): HasMany
    {
        return $this->hasMany(SubmissionResult::class)->orderBy('id');
    }
}
