<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'submission_id',
    'test_case_id',
    'judge0_token',
    'judge0_status_id',
    'status_description',
    'stdout',
    'stderr',
    'compile_output',
    'time_sec',
    'memory_kb',
    'passed',
])]
class SubmissionResult extends Model
{
    protected function casts(): array
    {
        return [
            'judge0_status_id' => 'integer',
            'time_sec' => 'float',
            'memory_kb' => 'integer',
            'passed' => 'boolean',
        ];
    }

    public function submission(): BelongsTo
    {
        return $this->belongsTo(Submission::class);
    }

    public function testCase(): BelongsTo
    {
        return $this->belongsTo(TestCase::class);
    }
}
