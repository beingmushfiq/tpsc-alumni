<?php

namespace App\Http\Controllers;

use App\Site\Modules;
use App\Site\PageData;
use App\Site\SiteContent;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Every public page. What is on it comes from the CMS. */
class PageController extends Controller
{
    /** Pages that belong to a module follow its switch. */
    public const MODULES = ['reunion' => 'reunion', 'news' => 'news', 'souvenir' => 'souvenir'];

    public function show(Request $request, SiteContent $site, Modules $modules, PageData $live, string $slug = 'home'): Response|RedirectResponse
    {
        $page = $site->get("page:{$slug}");
        abort_if($page === null || ($slug === 'home' && $request->path() === 'home'), 404);
        $module = self::MODULES[$slug] ?? null;

        if ($module && ! $modules->allows($module, $request->user())) {
            abort_unless(! $request->user() && $modules->needsSignIn($module), 404);

            return redirect()->guest('/login');
        }

        return Inertia::render('page', [
            'slug' => $slug,
            'page' => [...$page, 'sections' => array_values(array_filter($page['sections'], fn (array $section) => ! $section['hidden']))],
            'live' => $live->all($request->user(), array_column($page['sections'], 'type')),
        ]);
    }

    public function locale(Request $request): RedirectResponse
    {
        $locale = $request->validate(['locale' => 'required|in:bn,en'])['locale'];
        $request->session()->put('locale', $locale);
        $request->user()?->update(['locale' => $locale]);

        return back();
    }
}
