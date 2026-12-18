<?php

namespace App\Policies;

use App\Models\Submission;
use App\Models\User;

class SubmissionPolicy
{
    public function view(User $user, Submission $submission): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        if ($submission->user_id === $user->id) {
            return true;
        }

        return $user->isTeacher() && $submission->task->teacher_id === $user->id;
    }
}
