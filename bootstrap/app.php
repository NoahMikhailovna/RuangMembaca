<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->web(append: [
            \App\Http\Middleware\HandleInertiaRequests::class,
        ]);
        $middleware->alias([
            'admin' => \App\Http\Middleware\EnsureUserIsAdmin::class,
            'bukan-admin' => \App\Http\Middleware\EnsureNotAdmin::class,
        ]);
        // Webhook Saweria datang dari server Saweria, bukan dari browser.
        $middleware->validateCsrfTokens(except: [
            'webhooks/saweria',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
