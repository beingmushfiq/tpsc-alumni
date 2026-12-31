<?php

namespace App\Http\Controllers;

use App\Models\Batch;
use App\Models\ContactRequest;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MemberController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'q' => 'nullable|string|max:100',
            'year' => 'nullable|integer',
            'city' => 'nullable|string|max:100',
            'profession' => 'nullable|string|max:120',
        ]);
        $viewer = $request->user();
        $approved = fn () => Profile::query()->where('approval', 'approved')->whereHas('user', fn ($query) => $query->where('status', 'active'));

        $found = $approved()
            ->select('profiles.*')
            ->join('batches', 'batches.id', '=', 'profiles.batch_id')
            ->with('batch', 'user')
            ->when($filters['q'] ?? null, function ($query, $name) {
                $like = '%'.addcslashes($name, '%_\\').'%';
                $query->where(fn ($inner) => $inner->where('name_bn', 'like', $like)->orWhere('name_en', 'like', $like));
            })
            ->when($filters['year'] ?? null, fn ($query, $year) => $query->where('batches.year', $year))
            ->when($filters['city'] ?? null, fn ($query, $city) => $query->where('city', $city))
            ->when($filters['profession'] ?? null, fn ($query, $profession) => $query->where('profession', $profession))
            ->orderBy('batches.year')->orderBy('name_bn')->orderBy('user_id')
            ->paginate(40)
            ->withQueryString();

        $requests = ContactRequest::where('from_user_id', $viewer->id)->whereIn('to_user_id', $found->pluck('user_id'))->pluck('status', 'to_user_id');

        return Inertia::render('members', [
            'filters' => $filters,
            'years' => Batch::whereHas('profiles', fn ($query) => $query->where('approval', 'approved'))->orderBy('year')->pluck('year'),
            'cities' => $approved()->whereNotNull('city')->distinct()->orderBy('city')->pluck('city'),
            'professions' => $approved()->whereNotNull('profession')->distinct()->orderBy('profession')->pluck('profession'),
            'people' => collect($found->items())->map(fn (Profile $profile) => [
                'id' => $profile->user_id,
                'name' => $profile->displayName(),
                'year' => $profile->batch->year,
                'photo' => $profile->photoUrl(),
                'profession' => $profile->profession,
                'city' => $profile->city,
                'phone' => $this->canSeePhone($viewer, $profile, $requests->get($profile->user_id)) ? $profile->user->phone : null,
                'request' => $requests->get($profile->user_id),
                'self' => $profile->user_id === $viewer->id,
            ]),
            'prev' => $found->previousPageUrl(),
            'next' => $found->nextPageUrl(),
        ]);
    }

    public function askContact(Request $request, int $userId): RedirectResponse
    {
        $profile = Profile::where('approval', 'approved')->whereHas('user')->findOrFail($userId);
        abort_if($profile->user_id === $request->user()->id, 422);

        ContactRequest::firstOrCreate(['from_user_id' => $request->user()->id, 'to_user_id' => $userId]);

        return back();
    }

    public function answerContact(Request $request, int $id): RedirectResponse
    {
        $status = $request->validate(['status' => ['required', Rule::in(['accepted', 'declined'])]])['status'];

        ContactRequest::where('to_user_id', $request->user()->id)->where('status', 'pending')->findOrFail($id)->update(['status' => $status]);

        return back();
    }

    private function canSeePhone(User $viewer, Profile $profile, ?string $requestStatus): bool
    {
        return $viewer->id === $profile->user_id
            || $profile->phone_visibility === 'members'
            || ($profile->phone_visibility === 'batch' && $viewer->profile->batch_id === $profile->batch_id)
            || $requestStatus === 'accepted';
    }
}
