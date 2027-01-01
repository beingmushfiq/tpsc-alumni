<?php

namespace App\Http\Middleware;

use App\Http\Controllers\PageController;
use App\Models\Batch;
use App\Models\Photo;
use App\Models\Post;
use App\Models\User;
use App\Site\Modules;
use App\Site\SiteContent;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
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
            'site' => fn () => $this->site($user),
            'lastYear' => Batch::lastYear(),
            'notice' => fn () => $request->session()->get('notice'),
            'me' => fn () => $user ? [
                'name' => $user->profile?->displayName(),
                'approved' => $user->isApproved(),
                'roles' => $user->roles->pluck('role')->unique()->values(),
                'waiting' => $user->waitingForApproval(),
                'toReview' => $user->hasRole('super_admin') ? Post::where('status', 'submitted')->count() + Photo::where('status', 'submitted')->count() : 0,
            ] : null,
        ];
    }

    /** @return array<string, mixed> */
    private function site(?User $user): array
    {
        $content = app(SiteContent::class);
        $modules = app(Modules::class)->openTo($user);
        $menu = [];

        foreach ($content->published() as $key => $document) {
            $slug = Str::after($key, 'page:');
            $module = PageController::MODULES[$slug] ?? null;

            if (str_starts_with($key, 'page:') && $slug !== 'home' && $document['menu'] && (! $module || in_array($module, $modules, true))) {
                $menu[] = ['slug' => $slug, 'title' => $document['title']];
            }
        }

        return [
            ...$content->get('site'),
            'look' => $content->get('look'),
            'words' => (object) $content->get('messages')['screen'],
            'menu' => $menu,
            'modules' => $modules,
        ];
    }
}
