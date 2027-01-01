<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\SiteVersion;
use App\Site\PageData;
use App\Site\ScreenText;
use App\Site\SiteContent;
use App\Site\SiteRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\File;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** The CMS. Every route here is for super admins only. */
class CmsController extends Controller
{
    public function __construct(private SiteContent $site) {}

    public function show(Request $request, PageData $live): Response
    {
        return Inertia::render('cms', [
            'documents' => $this->site->drafts(),
            'waiting' => $this->site->waiting(),
            'catalogue' => [
                'sections' => config('site.sections'),
                'fonts' => config('site.fonts'),
                'sms' => array_map(fn (array $sms) => [...$sms, 'words' => ['bn' => $this->original($sms['source'], 'bn'), 'en' => $this->original($sms['source'], 'en')]], config('site.sms')),
                'tokens' => config('site.tokens'),
                'modules' => config('site.modules'),
                'screen' => ScreenText::defaults(),
                'fixedPages' => config('site.fixed_pages'),
                'builtIn' => array_keys(SiteRules::BUILT_IN),
            ],
            'live' => $live->all($request->user()),
        ]);
    }

    public function save(Request $request): JsonResponse
    {
        $data = $request->validate(['key' => 'required|string|max:80', 'revision' => 'required|integer|min:0', 'content' => 'required|array']);
        $this->ensureKnown($data['key']);
        $content = SiteRules::clean($data['key'], $data['content']);

        return $this->answer($this->site->saveDraft($data['key'], $content, $data['revision'], $request->user()->id), $content);
    }

    public function addPage(Request $request): JsonResponse
    {
        $slug = $request->validate(['slug' => 'required|string'])['slug'];

        if (! SiteRules::slugIsFree($slug) || isset($this->site->drafts()["page:{$slug}"]) || $this->site->get("page:{$slug}")) {
            throw ValidationException::withMessages(['content' => __('This address is taken or not allowed. Use small English letters, numbers and dashes.')]);
        }

        $content = SiteRules::clean("page:{$slug}", $request->validate(['content' => 'required|array'])['content']);

        return $this->answer($this->site->saveDraft("page:{$slug}", $content, 0, $request->user()->id), $content);
    }

    public function removePage(Request $request): JsonResponse
    {
        $data = $request->validate(['key' => 'required|string|max:80', 'revision' => 'required|integer|min:0']);
        $this->ensureKnown($data['key']);
        $slug = Str::after($data['key'], 'page:');
        abort_if(! str_starts_with($data['key'], 'page:') || in_array($slug, config('site.fixed_pages'), true), 422);

        return $this->answer($this->site->saveDraft($data['key'], null, $data['revision'], $request->user()->id));
    }

    public function publish(Request $request): RedirectResponse
    {
        $this->site->publish($request->user()->id);

        return back()->with('notice', __('The site is updated.'));
    }

    public function discard(): RedirectResponse
    {
        $this->site->discard();
        ActivityLog::record('site.discarded');

        return back()->with('notice', __('The unpublished changes are gone.'));
    }

    public function versions(Request $request): JsonResponse
    {
        $key = $request->validate(['key' => 'required|string|max:80'])['key'];

        return response()->json($this->site->versions($key)->map(fn (SiteVersion $version) => [
            'id' => $version->id,
            'at' => $version->created_at->toIso8601String(),
            'by' => $version->publisher?->profile?->displayName(),
            'content' => $version->content,
        ]));
    }

    public function upload(Request $request): JsonResponse
    {
        $request->validate(['image' => ['required', File::image()->types(['jpg', 'jpeg', 'png', 'webp'])->max('6mb')]]);
        $file = $request->file('image');
        // The name never comes from the person, so it cannot point anywhere else.
        $path = $file->storeAs('site', Str::lower(Str::random(24)).'.'.$file->extension(), 'public');
        ActivityLog::record('site.image', null, ['path' => $path]);

        return response()->json(['path' => '/storage/'.$path]);
    }

    private function ensureKnown(string $key): void
    {
        abort_unless(isset($this->site->drafts()[$key]), 404);
    }

    /** @param array<string, mixed>|null $content */
    private function answer(?int $revision, ?array $content = null): JsonResponse
    {
        return $revision === null
            ? response()->json(['message' => __('Another admin changed this a moment ago. Reload the page to see it.')], 409)
            : response()->json(['revision' => $revision, 'content' => $content, 'waiting' => $this->site->waiting()]);
    }

    /** The built-in SMS text, with the signs the CMS shows for filled-in values. */
    private function original(string $source, string $locale): string
    {
        static $bangla = null;
        $bangla ??= json_decode(file_get_contents(lang_path('bn.json')), true);
        $text = $locale === 'bn' ? ($bangla[$source] ?? $source) : $source;

        foreach (config('site.tokens') as $token => $signs) {
            $text = str_replace(":{$token}", $signs[$locale], $text);
        }

        return $text;
    }
}
