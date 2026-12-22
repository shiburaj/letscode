<?php

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LoginDemoAccountsTest extends TestCase
{
    public function test_demo_accounts_are_visible_outside_production(): void
    {
        $this->app->detectEnvironment(fn () => 'local');

        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/Login')
                ->where('showDemoAccounts', true)
                ->has('demoAccounts', 2)
            );
    }

    public function test_demo_accounts_are_hidden_in_production(): void
    {
        $this->app->detectEnvironment(fn () => 'production');

        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/Login')
                ->where('showDemoAccounts', false)
                ->has('demoAccounts', 0)
            );
    }
}
