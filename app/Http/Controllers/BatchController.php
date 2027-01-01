<?php

namespace App\Http\Controllers;

use App\Models\Batch;
use App\Models\Photo;
use App\Models\Post;
use App\Models\Profile;
use App\Models\RoleAssignment;
use App\Site\Modules;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Everything one batch has in common. Names of living members are only for approved members. */
class BatchController extends Controller
{
    public function show(Request $request, int $year, Modules $modules): Response
    {
        abort_unless($year >= Batch::FIRST_YEAR && $year <= Batch::lastYear(), 404);
        $user = $request->user();
        $batch = Batch::where('exam', 'SSC')->where('year', $year)->first();
        $souvenir = $modules->allows('souvenir', $user);
        $names = $batch && $modules->allows('members', $user);
        $mine = fn ($query) => $query->where('batch_id', $batch?->id ?? 0);
        $people = fn () => Profile::where('approval', 'approved')->where('batch_id', $batch?->id ?? 0)->whereHas('user', fn ($query) => $query->where('status', 'active'));

        return Inertia::render('batch', [
            'year' => $year,
            'count' => $people()->count(),
            'people' => $names ? $people()->orderBy('name_bn')->limit(24)->get()->map(fn (Profile $profile) => [
                'id' => $profile->user_id, 'name' => $profile->displayName(), 'photo' => $profile->photoUrl(),
            ]) : null,
            'representatives' => $names ? RoleAssignment::with('user.profile')->where('role', 'batch_representative')->where('batch_id', $batch->id)->whereHas('user')->get()
                ->map(fn (RoleAssignment $role) => $role->user->profile?->displayName())->filter()->values() : [],
            'writings' => $souvenir ? $mine(Post::shown('souvenir'))->with('user.profile', 'batch')->latest('id')->limit(12)->get()->map->line() : [],
            'photos' => $souvenir ? $mine(Photo::shown())->with('batch')->latest('id')->limit(12)->get()->map->shape() : [],
            'remembered' => $mine(Post::shown('memorial'))->with('user.profile')->orderBy('title')->get()->map(fn (Post $post) => [
                ...$post->only(['id', 'title', 'body']), 'writer' => $post->writer(), 'cover' => $post->coverUrl(),
            ]),
            'mayJoin' => ! $user,
            'maySend' => $souvenir && ($user?->isApproved() ?? false),
        ]);
    }
}
