<?php

namespace App\Http\Controllers;

use App\Models\MentorOffer;
use App\Models\MentorRequest;
use App\Models\User;
use App\Services\Sms\MemberSms;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Members offer help on a topic, and others ask for it. Numbers are shared only once the mentor says yes. */
class MentorController extends Controller
{
    /** Requests one member can have waiting at a time, so that nobody writes to everyone. */
    private const WAITING = 5;

    public function index(Request $request): Response
    {
        $user = $request->user();
        $text = $request->validate(['q' => 'nullable|string|max:100'])['q'] ?? '';
        $like = '%'.addcslashes($text, '%_\\').'%';
        $asked = MentorRequest::with('offer.user.profile.batch')->where('user_id', $user->id)->latest('id')->get();
        $offers = MentorOffer::open()->with('user.profile.batch')->where('user_id', '!=', $user->id)
            ->when($text !== '', fn ($query) => $query->where(fn ($inner) => $inner
                ->where('topic', 'like', $like)
                ->orWhere('details', 'like', $like)
                ->orWhereHas('user.profile', fn ($profile) => $profile->where('profession', 'like', $like)->orWhere('name_bn', 'like', $like)->orWhere('name_en', 'like', $like))))
            ->latest('id')->paginate(30)->withQueryString();

        return Inertia::render('mentors', [
            'q' => $text,
            'offers' => collect($offers->items())->map(fn (MentorOffer $offer) => [
                ...$offer->only(['id', 'topic', 'details']),
                ...$this->person($offer->user),
                'profession' => $offer->user->profile->profession,
                'asked' => $asked->where('mentor_offer_id', $offer->id)->whereIn('status', ['pending', 'accepted'])->isNotEmpty(),
            ]),
            'prev' => $offers->previousPageUrl(),
            'next' => $offers->nextPageUrl(),
            'asked' => $asked->filter(fn (MentorRequest $item) => $item->offer->user !== null)->map(fn (MentorRequest $item) => [
                ...$item->only(['id', 'note', 'status']),
                'topic' => $item->offer->topic,
                ...$this->person($item->offer->user, $item->status === 'accepted'),
            ])->values(),
            'own' => MentorOffer::where('user_id', $user->id)->with('requests.user.profile.batch')->latest('id')->get()->map(fn (MentorOffer $offer) => [
                ...$offer->only(['id', 'topic', 'details', 'is_open']),
                'requests' => $offer->requests->where('status', '!=', 'declined')->filter(fn (MentorRequest $item) => $item->user !== null)->map(fn (MentorRequest $item) => [
                    ...$item->only(['id', 'note', 'status']),
                    ...$this->person($item->user, $item->status === 'accepted'),
                ])->values(),
            ]),
        ]);
    }

    public function save(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'id' => 'nullable|integer',
            'topic' => 'required|string|max:150',
            'details' => 'nullable|string|max:1000',
            'is_open' => 'required|boolean',
        ]);
        $offer = isset($data['id'])
            ? MentorOffer::where('user_id', $request->user()->id)->findOrFail($data['id'])
            : new MentorOffer(['user_id' => $request->user()->id]);
        unset($data['id']);
        $offer->fill($data)->save();

        return redirect('/mentors')->with('notice', __('Saved.'));
    }

    public function ask(Request $request, int $id, MemberSms $sms): RedirectResponse
    {
        $user = $request->user();
        $note = $request->validate(['note' => 'required|string|max:1000'])['note'];

        $offer = DB::transaction(function () use ($user, $id, $note) {
            // One locked row per member keeps two quick taps from making two requests.
            User::lockForUpdate()->find($user->id);
            $offer = MentorOffer::open()->where('user_id', '!=', $user->id)->findOrFail($id);
            $mine = MentorRequest::where('user_id', $user->id);

            if ((clone $mine)->where('mentor_offer_id', $id)->whereIn('status', ['pending', 'accepted'])->exists()) {
                throw ValidationException::withMessages(['note' => __('You have already asked. Please wait for the answer.')]);
            }

            if ($mine->where('status', 'pending')->count() >= self::WAITING) {
                throw ValidationException::withMessages(['note' => __('Wait for an answer to your earlier requests first.')]);
            }

            MentorRequest::create(['mentor_offer_id' => $id, 'user_id' => $user->id, 'note' => $note]);

            return $offer;
        });
        $sms->send($offer->user, 'mentor', ['person' => $user->profile->displayName(), 'url' => url('/mentors')]);

        return redirect('/mentors')->with('notice', __('Your request has been sent.'));
    }

    /** The mentor accepts, declines or finishes. The person who asked may only finish. */
    public function answer(Request $request, int $id, MemberSms $sms): RedirectResponse
    {
        $user = $request->user();
        $status = $request->validate(['status' => ['required', Rule::in(['accepted', 'declined', 'finished'])]])['status'];
        $item = MentorRequest::with('offer.user.profile', 'user')->findOrFail($id);
        $mentor = $item->offer->user_id === $user->id;
        abort_unless($mentor || ($item->user_id === $user->id && $status === 'finished'), 404);
        // Only a waiting request can be answered, and only an open one finished, whoever taps first.
        $from = $status === 'finished' ? ($mentor ? ['accepted'] : ['pending', 'accepted']) : ['pending'];

        if (MentorRequest::whereKey($id)->whereIn('status', $from)->update(['status' => $status]) && $status === 'accepted') {
            $sms->send($item->user, 'mentored', ['person' => $user->profile->displayName(), 'phone' => $user->phone]);
        }

        return back()->with('notice', __('Saved.'));
    }

    /** @return array<string, mixed> */
    private function person(User $user, bool $phone = false): array
    {
        return [
            'name' => $user->profile->displayName(),
            'year' => $user->profile->batch->year,
            'photo' => $user->profile->photoUrl(),
            'phone' => $phone ? $user->phone : null,
        ];
    }
}
