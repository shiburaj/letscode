<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['judge0_id', 'name', 'monaco_language', 'default_template', 'is_active'])]
class JudgeLanguage extends Model
{
    protected function casts(): array
    {
        return [
            'judge0_id' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function tasks(): BelongsToMany
    {
        return $this->belongsToMany(Task::class, 'task_languages')
            ->withPivot('starter_code')
            ->withTimestamps();
    }
}
