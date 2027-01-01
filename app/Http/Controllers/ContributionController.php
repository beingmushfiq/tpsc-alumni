<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Batch;
use App\Models\Photo;
use App\Models\Post;
use App\Models\Setting;
use App\Services\Pictures;
use App\Site\Modules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Where a member sends writing, photos and words about someone who has died. */
class ContributionController extends Controller
{
    private const WAITING_LIMIT = 40;

    public function __construct(private Pictures $pictures) {}

    /** The last day for sending, or null while there is none. */
    public static function until(): ?string
    {
        return Setting::read('souvenir_until');
    }

    public static function isOpen(): bool
    {
        return self::until() === null || now('Asia/Dhaka')->format('Y-m-d') <= self::until();
    }

    public function show(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('contribute', [
            'open' => self::isOpen(),
            'until' => self::until(),
            'public' => app(Modules::class)->allows('souvenir', null),
            'year' => $user->profile->batch->year,
            'mayName' => $user->hasRole('super_admin'),
            'writing' => Post::where('user_id', $user->id)->whereIn('type', ['souvenir', 'memorial'])->with('batch')->latest('id')->get()
                ->map(fn (Post $post) => [...$post->only(['id', 'type', 'title', 'body', 'byline', 'status', 'reason']), 'year' => $post->batch?->year, 'cover' => $post->coverUrl()]),
            'photos' => Photo::where('user_id', $user->id)->with('batch')->latest('id')->get()
                ->map(fn (Photo $photo) => [...$photo->shape(), ...$photo->only(['status', 'reason'])]),
        ]);
    }

    public function saveWriting(Request $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'id' => 'nullable|integer',
            'type' => ['required', Rule::in(['souvenir', 'memorial'])],
            'title' => 'required|string|max:200',
            'body' => 'required|string|max:30000',
            'year' => 'required|integer|between:'.Batch::FIRST_YEAR.','.Batch::lastYear(),
            'byline' => 'nullable|string|max:150',
            'photo' => 'nullable|'.Pictures::RULES,
        ]);
        $admin = $user->hasRole('super_admin');
        // Published writing is changed by asking a super admin to take it down first.
        $post = isset($data['id'])
            ? Post::where('user_id', $user->id)->whereIn('status', ['submitted', 'rejected'])->findOrFail($data['id'])
            : new Post(['user_id' => $user->id]);
        $this->ensureOpen($request, $post->exists);

        $old = $post->cover_path;
        $post->fill([
            'type' => $data['type'],
            'title' => $data['title'],
            'body' => $data['body'],
            // Writing belongs to the writer's batch; a memory belongs to the batch of the person remembered.
            'batch_id' => Batch::firstOrCreate(['exam' => 'SSC', 'year' => $data['type'] === 'memorial' || $admin ? $data['year'] : $user->profile->batch->year])->id,
            'byline' => $admin ? ($data['byline'] ?? null) : null,
            'status' => 'submitted',
            'reason' => null,
        ]);

        if ($request->file('photo')) {
            $image = $this->pictures->open($request->file('photo'));
            $post->cover_path = $this->pictures->name('souvenir');
            $this->pictures->write($image, $post->cover_path, ...$this->pictures->within($image, 1200));
        }

        $post->save();
        $old && $old !== $post->cover_path && Storage::disk('local')->delete($old);

        return redirect('/contribute')->with('notice', __('Thank you. It appears once a super admin approves it.'));
    }

    /** Called once for each photo, so a weak connection never loses the whole set. */
    public function savePhoto(Request $request): JsonResponse
    {
        $this->ensureOpen($request);
        $data = $request->validate([
            'photo' => 'required|'.Pictures::RULES,
            'caption' => 'nullable|string|max:300',
            'taken_year' => 'nullable|integer|between:1940,'.Batch::lastYear(),
        ]);
        $image = $this->pictures->open($request->file('photo'));
        $photo = new Photo([
            'user_id' => $request->user()->id,
            'batch_id' => $request->user()->profile->batch_id,
            'path' => $this->pictures->name('gallery'),
            'caption' => $data['caption'] ?? null,
            'taken_year' => $data['taken_year'] ?? null,
        ]);
        [$photo->width, $photo->height] = $this->pictures->within($image, 1800);
        $this->pictures->write($image, $photo->path, $photo->width, $photo->height);
        $this->pictures->write($image, $photo->smallPath(), ...$this->pictures->within($image, 760));
        $photo->save();

        return response()->json(['id' => $photo->id], 201);
    }

    public function remove(Request $request, string $kind, int $id): RedirectResponse
    {
        $item = ($kind === 'photo' ? Photo::query() : Post::query()->whereIn('type', ['souvenir', 'memorial']))->where('user_id', $request->user()->id)->findOrFail($id);
        $files = $item instanceof Photo ? $item->files() : array_filter([$item->cover_path]);
        $item->delete();
        Storage::disk('local')->delete($files);
        ActivityLog::record("souvenir.{$kind}.removed", $item);

        return back()->with('notice', __('Removed.'));
    }

    /** Someone asked to correct their writing may still do so after the last day. */
    private function ensureOpen(Request $request, bool $correcting = false): void
    {
        $user = $request->user();

        if (! self::isOpen() && ! $correcting && ! $user->hasRole('super_admin')) {
            throw ValidationException::withMessages(['title' => __('The last day for sending has passed.'), 'photo' => __('The last day for sending has passed.')]);
        }

        $waiting = Post::where('user_id', $user->id)->where('status', 'submitted')->count() + Photo::where('user_id', $user->id)->where('status', 'submitted')->count();

        if (! $correcting && $waiting >= self::WAITING_LIMIT) {
            throw ValidationException::withMessages(['title' => __('Please wait until the earlier ones are checked.'), 'photo' => __('Please wait until the earlier ones are checked.')]);
        }
    }
}
