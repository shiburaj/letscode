<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'teacher_id',
    'title',
    'slug',
    'description',
    'difficulty',
    'time_limit_sec',
    'memory_limit_kb',
    'is_published',
    'due_at',
])]
class Task extends Model
{
    protected function casts(): array
    {
        return [
            'time_limit_sec' => 'float',
            'memory_limit_kb' => 'integer',
            'is_published' => 'boolean',
            'due_at' => 'datetime',
        ];
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function languages(): BelongsToMany
    {
        return $this->belongsToMany(JudgeLanguage::class, 'task_languages')
            ->withPivot('starter_code')
            ->withTimestamps()
            ->orderBy('judge_languages.name');
    }

    public function testCases(): HasMany
    {
        return $this->hasMany(TestCase::class)->orderBy('sort_order')->orderBy('id');
    }

    public function sampleTestCases(): HasMany
    {
        return $this->hasMany(TestCase::class)
            ->where('is_sample', true)
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class)->latest('id');
    }
}
