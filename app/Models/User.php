<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable([
    'name',
    'email',
    'password',
    'role',
    'teacher_request_status',
    'teacher_request_note',
    'teacher_requested_at',
    'teacher_reviewed_at',
    'teacher_invite_token_id',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    public const ROLE_STUDENT = 'student';
    public const ROLE_TEACHER = 'teacher';
    public const ROLE_ADMIN = 'admin';

    public const TEACHER_REQUEST_PENDING = 'pending';
    public const TEACHER_REQUEST_APPROVED = 'approved';
    public const TEACHER_REQUEST_REJECTED = 'rejected';

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'teacher_requested_at' => 'datetime',
            'teacher_reviewed_at' => 'datetime',
        ];
    }

    public function isTeacher(): bool
    {
        return in_array($this->role, [self::ROLE_TEACHER, self::ROLE_ADMIN], true);
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isStudent(): bool
    {
        return $this->role === self::ROLE_STUDENT;
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'teacher_id');
    }

    public function teachingClassrooms(): HasMany
    {
        return $this->hasMany(Classroom::class, 'teacher_id');
    }

    public function enrolledClassrooms(): BelongsToMany
    {
        return $this->belongsToMany(Classroom::class, 'classroom_user')
            ->withPivot('joined_at')
            ->withTimestamps();
    }

    public function unlockedTasks(): BelongsToMany
    {
        return $this->belongsToMany(Task::class, 'task_unlocks')
            ->withPivot('unlocked_at')
            ->withTimestamps();
    }

    public function competitions(): BelongsToMany
    {
        return $this->belongsToMany(Competition::class, 'competition_participants')
            ->withPivot('joined_at')
            ->withTimestamps();
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }

    public function hasPendingTeacherRequest(): bool
    {
        return $this->role === self::ROLE_STUDENT
            && $this->teacher_request_status === self::TEACHER_REQUEST_PENDING;
    }

    public function teacherInviteToken(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(TeacherInviteToken::class, 'teacher_invite_token_id');
    }
}
