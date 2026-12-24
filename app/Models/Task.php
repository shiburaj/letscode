<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

#[Fillable([
    'teacher_id',
    'classroom_id',
    'title',
    'slug',
    'description',
    'difficulty',
    'time_limit_sec',
    'memory_limit_kb',
    'is_published',
    'is_task_of_the_day',
    'task_of_the_day_at',
    'visibility',
    'access_code',
    'due_at',
])]
class Task extends Model
{
    public const VISIBILITY_PUBLIC = 'public';
    public const VISIBILITY_PRIVATE = 'private';

    protected function casts(): array
    {
        return [
            'time_limit_sec' => 'float',
            'memory_limit_kb' => 'integer',
            'is_published' => 'boolean',
            'is_task_of_the_day' => 'boolean',
            'task_of_the_day_at' => 'datetime',
            'due_at' => 'datetime',
        ];
    }

    public function isPrivate(): bool
    {
        return $this->visibility === self::VISIBILITY_PRIVATE;
    }

    public function markAsTaskOfTheDay(): void
    {
        DB::transaction(function (): void {
            self::query()
                ->where('id', '!=', $this->id)
                ->where('is_task_of_the_day', true)
                ->update([
                    'is_task_of_the_day' => false,
                    'task_of_the_day_at' => null,
                ]);

            $this->update([
                'is_task_of_the_day' => true,
                'task_of_the_day_at' => now(),
            ]);
        });
    }

    public function clearTaskOfTheDay(): void
    {
        $this->update([
            'is_task_of_the_day' => false,
            'task_of_the_day_at' => null,
        ]);
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function classroom(): BelongsTo
    {
        return $this->belongsTo(Classroom::class, 'classroom_id');
    }

    public function unlockedByUsers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'task_unlocks')
            ->withPivot('unlocked_at')
            ->withTimestamps();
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

    public function competitions(): BelongsToMany
    {
        return $this->belongsToMany(Competition::class, 'competition_task')
            ->withPivot(['label', 'points_override', 'sort_order'])
            ->withTimestamps();
    }

    public function scopeAccessibleTo(Builder $query, User $user): Builder
    {
        if ($user->isAdmin()) {
            return $query;
        }

        return $query->where('is_published', true)->where(function (Builder $q) use ($user) {
            // 1. Public standalone tasks
            $q->where(function (Builder $sub) {
                $sub->where('visibility', self::VISIBILITY_PUBLIC)
                    ->whereNull('classroom_id');
            })
            // 2. Public class tasks where the user is enrolled in the class
            ->orWhere(function (Builder $sub) use ($user) {
                $sub->where('visibility', self::VISIBILITY_PUBLIC)
                    ->whereHas('classroom.students', fn (Builder $sq) => $sq->where('users.id', $user->id));
            })
            // 3. Private tasks unlocked by this user with the 6-digit access code
            ->orWhere(function (Builder $sub) use ($user) {
                $sub->where('visibility', self::VISIBILITY_PRIVATE)
                    ->whereHas('unlockedByUsers', fn (Builder $uq) => $uq->where('users.id', $user->id));
            })
            // 4. Tasks owned by this teacher
            ->when($user->isTeacher(), function (Builder $sub) use ($user) {
                $sub->orWhere('teacher_id', $user->id);
            });
        });
    }

    public static function generateUniqueAccessCode(): string
    {
        do {
            $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        } while (self::where('access_code', $code)->exists());

        return $code;
    }
}
