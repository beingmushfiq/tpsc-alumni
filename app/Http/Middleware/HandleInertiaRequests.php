<?php

namespace App\Http\Middleware;

use App\Models\Batch;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    /** @return array<string, mixed> */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'locale' => app()->getLocale(),
            'lastYear' => Batch::lastYear(),
            'notice' => fn () => $request->session()->get('notice'),
            'me' => fn () => $user ? [
                'name' => $user->profile?->displayName(),
                'approved' => $user->isApproved(),
                'roles' => $user->roles->pluck('role')->unique()->values(),
            ] : null,
        ];
    }
}
