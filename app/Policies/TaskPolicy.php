<?php

namespace App\Policies;

use App\Models\Task;
use App\Models\User;

class TaskPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Task $task): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        if ($user->isTeacher() && $task->teacher_id === $user->id) {
            return true;
        }

        if (! $task->is_published) {
            return false;
        }

        if ($task->isPrivate()) {
            return $task->unlockedByUsers()->where('users.id', $user->id)->exists();
        }

        if ($task->classroom_id !== null) {
            return $task->classroom()->whereHas('students', fn ($q) => $q->where('users.id', $user->id))->exists();
        }

        return true;
    }

    public function create(User $user): bool
    {
        return $user->isTeacher();
    }

    public function update(User $user, Task $task): bool
    {
        return $user->isAdmin() || ($user->isTeacher() && $task->teacher_id === $user->id);
    }

    public function delete(User $user, Task $task): bool
    {
        return $this->update($user, $task);
    }
}
