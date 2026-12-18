<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class SyncAdminAccount extends Command
{
    protected $signature = 'admin:sync';

    protected $description = 'Create or update the system administrator account from .env credentials';

    public function handle(): int
    {
        $email = trim((string) config('admin.email'));
        $password = (string) config('admin.password');
        $name = trim((string) config('admin.name', 'System Admin')) ?: 'System Admin';

        if ($email === '' || $password === '') {
            $this->warn('ADMIN_EMAIL or ADMIN_PASSWORD is not configured in .env. Skipping admin sync.');

            return self::SUCCESS;
        }

        User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => $password,
                'role' => User::ROLE_ADMIN,
            ]
        );

        $this->info("System admin synced for {$email}.");

        return self::SUCCESS;
    }
}
