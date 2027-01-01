<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Album;
use App\Models\Photo;
use App\Models\Post;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Super admins check every piece of writing and every photo before it appears. */
class ReviewController extends Controller
{
    public function index(Request $request): Response
    {
        $status = $request->validate(['show' => 'nullable|in:published'])['show'] ?? 'submitted';
        $posts = Post::whereIn('type', ['souvenir', 'memorial'])->where('status', $status)->with('user.profile', 'batch')->orderBy('id')->paginate(15, pageName: 'writing')->withQueryString();
        $photos = Photo::where('status', $status)->with('user.profile', 'batch', 'album')->orderBy('id')->paginate(24, pageName: 'photo')->withQueryString();

        return Inertia::render('review', [
            'show' => $status,
            'until' => ContributionController::until(),
            'albums' => Album::orderBy('title')->pluck('title'),
            'writing' => [
                'total' => $posts->total(), 'prev' => $posts->previousPageUrl(), 'next' => $posts->nextPageUrl(),
                'items' => collect($posts->items())->map(fn (Post $post) => [
                    ...$post->only(['id', 'type', 'title', 'body']), 'writer' => $post->writer(), 'year' => $post->batch?->year, 'cover' => $post->coverUrl(),
                    'version' => $post->updated_at->getTimestamp(),
                ]),
            ],
            'photos' => [
                'total' => $photos->total(), 'prev' => $photos->previousPageUrl(), 'next' => $photos->nextPageUrl(),
                'items' => collect($photos->items())->map(fn (Photo $photo) => [
                    ...$photo->shape(), 'writer' => $photo->user?->profile?->displayName() ?? '', 'album' => $photo->album?->title,
                ]),
            ],
        ]);
    }

    public function decide(Request $request, string $kind, int $id): RedirectResponse
    {
        $data = $request->validate([
            'decision' => ['required', Rule::in(['published', 'rejected'])],
            'reason' => 'required_if:decision,rejected|nullable|string|max:300',
            'title' => 'exclude_unless:decision,published|nullable|string|max:200',
            'body' => 'exclude_unless:decision,published|nullable|string|max:30000',
            'caption' => 'exclude_unless:decision,published|nullable|string|max:300',
            'album' => 'exclude_unless:decision,published|nullable|string|max:200',
            'version' => 'nullable|integer',
        ]);

        $fresh = DB::transaction(function () use ($request, $kind, $id, $data) {
            $item = ($kind === 'photo' ? Photo::query() : Post::query()->whereIn('type', ['souvenir', 'memorial']))->whereIn('status', ['submitted', 'published'])->lockForUpdate()->findOrFail($id);

            // The writer may have sent a new text while this one was being read.
            if ($kind === 'writing' && $data['decision'] === 'published' && (int) ($data['version'] ?? 0) !== $item->updated_at->getTimestamp()) {
                return false;
            }

            $item->fill([
                'status' => $data['decision'],
                'reason' => $data['decision'] === 'rejected' ? $data['reason'] : null,
                'reviewed_by' => $request->user()->id,
                'published_at' => $data['decision'] === 'published' ? ($item->published_at ?? now()) : null,
            ]);

            if ($data['decision'] === 'published') {
                $kind === 'photo'
                    ? $item->fill(['caption' => $data['caption'] ?? null, 'album_id' => filled($data['album'] ?? null) ? Album::firstOrCreate(['title' => trim($data['album'])])->id : null])
                    : $item->fill(array_filter(['title' => $data['title'] ?? null, 'body' => $data['body'] ?? null], filled(...)));
            }

            $item->save();
            ActivityLog::record("souvenir.{$kind}.{$data['decision']}", $item, array_filter(['reason' => $item->reason]));

            return true;
        });

        return back()->with('notice', $fresh ? __('Saved.') : __('The writer has just changed this. Please read it again.'));
    }

    public function settings(Request $request): RedirectResponse
    {
        $until = $request->validate(['until' => 'nullable|date_format:Y-m-d'])['until'] ?? null;
        Setting::put('souvenir_until', $until);
        ActivityLog::record('souvenir.until', null, ['until' => $until]);

        return back()->with('notice', __('Saved.'));
    }
}
