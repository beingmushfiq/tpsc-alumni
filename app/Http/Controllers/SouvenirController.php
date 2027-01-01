<?php

namespace App\Http\Controllers;

use App\Models\Album;
use App\Models\Batch;
use App\Models\Photo;
use App\Models\Post;
use App\Site\Modules;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as AnyResponse;

/** Reading the souvenir and looking at the photos. */
class SouvenirController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate(['q' => 'nullable|string|max:100', 'year' => 'nullable|integer']);
        $posts = Post::shown('souvenir')
            ->select('posts.*')
            ->leftJoin('batches', 'batches.id', '=', 'posts.batch_id')
            ->with('user.profile', 'batch')
            ->when($filters['year'] ?? null, fn ($query, $year) => $query->where('batches.year', $year))
            ->when($filters['q'] ?? null, function ($query, $text) {
                $like = '%'.addcslashes($text, '%_\\').'%';
                $query->where(fn ($inner) => $inner->where('title', 'like', $like)->orWhere('body', 'like', $like)->orWhere('byline', 'like', $like)
                    ->orWhereHas('user.profile', fn ($profile) => $profile->where('name_bn', 'like', $like)->orWhere('name_en', 'like', $like)));
            })
            ->orderBy('batches.year')->orderBy('posts.id')
            ->paginate(40)->withQueryString();

        return Inertia::render('souvenir/writings', [
            'filters' => $filters,
            'years' => Batch::whereIn('id', Post::shown('souvenir')->select('batch_id'))->orderBy('year')->pluck('year'),
            'posts' => collect($posts->items())->map->line(),
            'prev' => $posts->previousPageUrl(),
            'next' => $posts->nextPageUrl(),
        ]);
    }

    public function read(Request $request, int $id, Modules $modules): Response
    {
        $post = Post::whereIn('type', ['souvenir', 'memorial'])->where('status', 'published')->with('user.profile', 'batch')->findOrFail($id);
        abort_if($post->type === 'memorial' && ! $modules->allows('batches', $request->user()), 404);
        $near = fn (string $sign, string $order) => Post::shown('souvenir')->where('id', $sign, $id)->orderBy('id', $order)->first(['id', 'title']);

        return Inertia::render('souvenir/read', [
            'post' => [...$post->only(['id', 'type', 'title', 'body']), 'writer' => $post->writer(), 'year' => $post->batch?->year, 'cover' => $post->coverUrl()],
            'before' => $post->type === 'souvenir' ? $near('<', 'desc') : null,
            'after' => $post->type === 'souvenir' ? $near('>', 'asc') : null,
        ]);
    }

    public function gallery(Request $request): Response
    {
        $filters = $request->validate(['album' => 'nullable|integer', 'decade' => 'nullable|integer|between:1940,2100', 'year' => 'nullable|integer']);
        $photos = Photo::shown()->with('batch')
            ->when($filters['album'] ?? null, fn ($query, $album) => $query->where('album_id', $album))
            ->when($filters['decade'] ?? null, fn ($query, $decade) => $query->whereBetween('taken_year', [$decade, $decade + 9]))
            ->when($filters['year'] ?? null, fn ($query, $year) => $query->whereHas('batch', fn ($batch) => $batch->where('year', $year)))
            ->latest('published_at')->latest('id')
            ->paginate(60)->withQueryString();

        return Inertia::render('souvenir/gallery', [
            'filters' => $filters,
            'albums' => Album::whereHas('photos', fn ($query) => $query->where('status', 'published'))->orderBy('title')->get(['id', 'title']),
            'decades' => Photo::shown()->whereNotNull('taken_year')->selectRaw('DISTINCT FLOOR(taken_year / 10) * 10 AS decade')->orderBy('decade')->pluck('decade')->map(fn ($decade) => (int) $decade),
            'photos' => collect($photos->items())->map->shape(),
            'prev' => $photos->previousPageUrl(),
            'next' => $photos->nextPageUrl(),
        ]);
    }

    /** Anything not published yet is only for its sender and the super admins who review it. */
    public function picture(Request $request, string $kind, int $id, Modules $modules): AnyResponse
    {
        $item = $kind === 'cover' ? Post::whereNotNull('cover_path')->findOrFail($id) : Photo::findOrFail($id);
        $user = $request->user();
        $souvenir = $modules->allows('souvenir', $user) && ! ($item instanceof Post && $item->type === 'memorial');
        $public = $item->status === 'published' && ($souvenir || $modules->allows('batches', $user));
        abort_unless($public || ($user && ($user->id === $item->user_id || $user->hasRole('super_admin'))), 404);

        $path = match ($kind) {
            'cover' => $item->cover_path,
            'small' => $item->smallPath(),
            default => $item->path,
        };

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, max-age=86400']);
    }
}
