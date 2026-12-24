<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'teacher_id',
    'classroom_id',
    'title',
    'slug',
    'description',
    'visibility',
    'join_code',
    'scoring_mode',
    'penalty_minutes',
    'freeze_leaderboard_minutes',
    'starts_at',
    'ends_at',
    'is_published',
])]
class Competition extends Model
{
    public const VISIBILITY_PUBLIC = 'public';
    public const VISIBILITY_PRIVATE = 'private';

    public const SCORING_POINTS = 'points';
    public const SCORING_ICPC = 'icpc';

    protected function casts(): array
    {
        return [
            'penalty_minutes' => 'integer',
            'freeze_leaderboard_minutes' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'is_published' => 'boolean',
        ];
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function classroom(): BelongsTo
    {
        return $this->belongsTo(Classroom::class, 'classroom_id');
    }

    public function tasks(): BelongsToMany
    {
        return $this->belongsToMany(Task::class, 'competition_task')
            ->withPivot(['label', 'points_override', 'sort_order'])
            ->withTimestamps()
            ->orderBy('competition_task.sort_order')
            ->orderBy('competition_task.id');
    }

    public function participants(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'competition_participants')
            ->withPivot('joined_at')
            ->withTimestamps()
            ->orderBy('users.name');
    }

    public function progressRecords(): HasMany
    {
        return $this->hasMany(CompetitionTaskProgress::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class)->latest('id');
    }

    public function isPrivate(): bool
    {
        return $this->visibility === self::VISIBILITY_PRIVATE;
    }

    public function status(): string
    {
        $now = now();
        if ($now->lt($this->starts_at)) {
            return 'upcoming';
        }
        if ($now->gt($this->ends_at)) {
            return 'ended';
        }

        return 'live';
    }

    public function isLive(): bool
    {
        return $this->status() === 'live';
    }

    public function isUpcoming(): bool
    {
        return $this->status() === 'upcoming';
    }

    public function isEnded(): bool
    {
        return $this->status() === 'ended';
    }

    public function freezeStartsAt()
    {
        if (! $this->freeze_leaderboard_minutes || $this->freeze_leaderboard_minutes <= 0) {
            return null;
        }

        return $this->ends_at->copy()->subMinutes($this->freeze_leaderboard_minutes);
    }

    public function isFrozen(): bool
    {
        $freezeAt = $this->freezeStartsAt();

        return $freezeAt !== null && now()->gte($freezeAt) && ! $this->isEnded();
    }

    public function scopeAccessibleTo(Builder $query, User $user): Builder
    {
        if ($user->isAdmin()) {
            return $query;
        }

        return $query->where('is_published', true)->where(function (Builder $q) use ($user) {
            // Public standalone competitions
            $q->where(function (Builder $sub) {
                $sub->where('visibility', self::VISIBILITY_PUBLIC)
                    ->whereNull('classroom_id');
            })
            // Public class competitions for enrolled students
            ->orWhere(function (Builder $sub) use ($user) {
                $sub->where('visibility', self::VISIBILITY_PUBLIC)
                    ->whereHas('classroom.students', fn (Builder $sq) => $sq->where('users.id', $user->id));
            })
            // Competitions the user already joined (e.g. private via join code)
            ->orWhereHas('participants', fn (Builder $pq) => $pq->where('users.id', $user->id))
            // Competitions owned by this teacher
            ->when($user->isTeacher(), function (Builder $sub) use ($user) {
                $sub->orWhere('teacher_id', $user->id);
            });
        });
    }

    public static function generateUniqueJoinCode(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $maxIdx = strlen($alphabet) - 1;

        do {
            $code = 'CMP-';
            for ($i = 0; $i < 6; $i++) {
                $code .= $alphabet[random_int(0, $maxIdx)];
            }
        } while (self::where('join_code', $code)->exists());

        return $code;
    }

    public static function labelForIndex(int $index): string
    {
        $label = '';
        $n = $index;
        do {
            $label = chr(65 + ($n % 26)).$label;
            $n = intdiv($n, 26) - 1;
        } while ($n >= 0);

        return $label;
    }
}
