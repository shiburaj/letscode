<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ProxyHeadersTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_behind_https_reverse_proxy_redirects_over_https_and_persists_session(): void
    {
        $admin = User::factory()->create([
            'email' => 'proxy-admin@letscode.test',
            'password' => 'Password123!',
            'role' => User::ROLE_ADMIN,
        ]);

        $manifest = public_path('build/manifest.json');
        $version = file_exists($manifest) ? hash_file('xxh128', $manifest) : '';

        $headers = [
            'X-Forwarded-Proto' => 'https',
            'X-Forwarded-Host' => 'demo-tunnel.trycloudflare.com',
            'X-Forwarded-Port' => '443',
            'CF-Visitor' => '{"scheme":"https"}',
        ];

        $inertiaHeaders = [
            ...$headers,
            'X-Inertia' => 'true',
            'X-Inertia-Version' => $version,
        ];

        // Inertia XHR login request
        $loginRes = $this->withHeaders($inertiaHeaders)->post('/login', [
            'email' => $admin->email,
            'password' => 'Password123!',
        ]);

        $loginRes->assertRedirect('https://demo-tunnel.trycloudflare.com/admin');

        Http::fake(['*/about' => Http::response(['version' => '1.13.1'], 200)]);

        // Follow to admin dashboard
        $adminRes = $this->withHeaders($headers)->get('/admin');
        $adminRes->assertOk();
        $this->assertStringContainsString('no-store', (string) $adminRes->headers->get('Cache-Control'));

        // Navigate via Inertia XHR to other authenticated pages
        $this->withHeaders($inertiaHeaders)->get('/tasks')->assertOk();
        $this->withHeaders($inertiaHeaders)->get('/teacher/tasks')->assertOk();
        $this->withHeaders($inertiaHeaders)->get('/classes')->assertOk();
    }
}
