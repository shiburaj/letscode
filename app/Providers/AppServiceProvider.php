<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        } elseif (! $this->app->runningInConsole()) {
            $request = request();
            $cfVisitor = (string) $request->header('CF-Visitor', '');
            if (
                $request->isSecure()
                || $request->header('X-Forwarded-Proto') === 'https'
                || str_contains($cfVisitor, '"https"')
            ) {
                URL::forceScheme('https');
            }
        }

        RateLimiter::for('submissions', function (Request $request) {
            return Limit::perMinute(15)->by($request->user()?->id ?: $request->ip());
        });

        RateLimiter::for('codes', function (Request $request) {
            return Limit::perMinute(10)->by($request->user()?->id ?: $request->ip());
        });
    }
}
