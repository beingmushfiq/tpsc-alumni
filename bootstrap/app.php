<?php

use App\Http\Middleware\EnsureActive;
use App\Http\Middleware\EnsureModule;
use App\Http\Middleware\EnsureProfile;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SetLocale;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->web(append: [EnsureActive::class, SetLocale::class, HandleInertiaRequests::class]);
        $middleware->alias(['profile' => EnsureProfile::class, 'role' => EnsureRole::class, 'module' => EnsureModule::class]);
        $middleware->redirectGuestsTo('/login');
        $middleware->redirectUsersTo('/me');
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // An expired page or too many tries becomes a short message on the same screen.
        $exceptions->respond(function (Response $response, Throwable $error, Request $request) {
            $notice = match ($response->getStatusCode()) {
                419 => __('This page had expired. Please try again.'),
                429 => __('Too many tries. Please wait a little and try again.'),
                default => null,
            };

            return $notice && $request->header('X-Inertia') ? back()->with('notice', $notice) : $response;
        });
    })->create();
