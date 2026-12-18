<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['task_id', 'stdin', 'expected_output', 'is_sample', 'points', 'sort_order'])]
class TestCase extends Model
{
    protected function casts(): array
    {
        return [
            'is_sample' => 'boolean',
            'points' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (TestCase $testCase): void {
            if ($testCase->stdin !== null) {
                $testCase->stdin = str_replace(["\r\n", "\r"], "\n", $testCase->stdin);
            }
            if ($testCase->expected_output !== null) {
                $testCase->expected_output = str_replace(["\r\n", "\r"], "\n", $testCase->expected_output);
            }
        });
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }
}
