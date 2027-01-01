<?php

namespace App\Http\Middleware;

use App\Site\Modules;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureModule
{
    public function __construct(private Modules $modules) {}

    public function handle(Request $request, Closure $next, string $module): Response
    {
        if ($this->modules->allows($module, $request->user())) {
            return $next($request);
        }

        abort_unless(! $request->user() && $this->modules->needsSignIn($module), 404);

        return redirect()->guest('/login');
    }
}
