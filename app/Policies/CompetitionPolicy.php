<?php

namespace App\Policies;

use App\Models\Competition;
use App\Models\User;

class CompetitionPolicy
{
    public function view(User $user, Competition $competition): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        if ($user->isTeacher() && $competition->teacher_id === $user->id) {
            return true;
        }

        if (! $competition->is_published) {
            return false;
        }

        if ($competition->participants()->where('users.id', $user->id)->exists()) {
            return true;
        }

        if ($competition->isPrivate()) {
            return false;
        }

        if ($competition->classroom_id !== null) {
            return $competition->classroom()
                ->whereHas('students', fn ($q) => $q->where('users.id', $user->id))
                ->exists();
        }

        return true;
    }

    public function create(User $user): bool
    {
        return $user->isTeacher();
    }

    public function update(User $user, Competition $competition): bool
    {
        return $user->isAdmin() || ($user->isTeacher() && $competition->teacher_id === $user->id);
    }

    public function delete(User $user, Competition $competition): bool
    {
        return $this->update($user, $competition);
    }
}
