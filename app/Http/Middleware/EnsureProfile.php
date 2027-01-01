<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** `profile` needs a filled-in profile; `profile:approved` also needs the batch's approval. */
class EnsureProfile
{
    public function handle(Request $request, Closure $next, ?string $level = null): Response
    {
        $user = $request->user();

        if (! $user->profile) {
            return redirect('/join/profile');
        }

        if ($level === 'approved' && ! $user->isApproved()) {
            return redirect('/me')->with('notice', __('This opens once your batch approves you.'));
        }

        return $next($request);
    }
}
