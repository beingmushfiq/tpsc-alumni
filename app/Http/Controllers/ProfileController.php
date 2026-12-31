<?php

namespace App\Http\Controllers;

use App\Models\Batch;
use App\Models\ContactRequest;
use App\Models\Event;
use App\Models\Profile;
use App\Models\Registration;
use App\Models\RepresentativeOffer;
use App\Models\User;
use App\Site\Answers;
use App\Site\Modules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    public function __construct(private Answers $answers) {}

    public function edit(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('join/profile', [
            'profile' => $user->profile ? [
                ...$user->profile->only(['name_bn', 'name_en', 'phone_visibility']),
                'year' => $user->profile->batch->year,
            ] : null,
            'answers' => (object) $this->answers->of($user->profile),
            'questions' => $this->answers->questions(),
            'batchLocked' => $this->batchIsLocked($user),
            'hasPassword' => $user->password !== null,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();
        $isNew = ! $user->profile;

        $data = $request->validate([
            'name' => 'required|string|max:150',
            'year' => 'required|integer|between:'.Batch::FIRST_YEAR.','.Batch::lastYear(),
            'phone_visibility' => ['required', Rule::in(['request', 'batch', 'members'])],
            'password' => [$user->password === null ? 'required' : 'nullable', Password::min(8)],
            ...$this->answers->rules(),
        ], [], $this->answers->names());

        if (! $isNew && $this->batchIsLocked($user) && $user->profile->batch->year !== (int) $data['year']) {
            throw ValidationException::withMessages(['year' => __('Your batch can only be changed by an admin now.')]);
        }

        DB::transaction(function () use ($user, $data) {
            $profile = $user->profile ?? new Profile;
            // A name typed in Bangla letters is the Bangla name; anything else is the English one.
            $nameColumn = preg_match('/\p{Bengali}/u', $data['name']) ? 'name_bn' : 'name_en';

            $profile->fill([
                'phone_visibility' => $data['phone_visibility'],
                $nameColumn => $data['name'],
                'batch_id' => Batch::firstOrCreate(['exam' => 'SSC', 'year' => $data['year']])->id,
            ]);
            $profile->user_id = $user->id;
            $this->answers->fill($profile, $data);

            if ($profile->approval === 'rejected') {
                $profile->approval = 'pending';
            }

            $profile->save();

            if (! empty($data['password'])) {
                $user->update(['password' => $data['password']]);
            }
        });

        return $isNew ? redirect(app(Modules::class)->allows('reunion', $user->fresh()) ? '/reunion/register' : '/me') : redirect('/me')->with('notice', __('Saved.'));
    }

    public function me(Request $request): Response
    {
        $user = $request->user();
        $registration = $user->registrations()
            ->with(['payments' => fn ($query) => $query->latest('id')])
            ->withCount('attendees')
            ->where('event_id', Event::reunion()->id)
            ->first();

        return Inertia::render('me', [
            'profile' => [
                ...$user->profile->only(['approval', 'profession', 'city', 'phone_visibility']),
                'name' => $user->profile->displayName(),
                'year' => $user->profile->batch->year,
                'phone' => $user->phone,
                'photo' => $user->profile->photoUrl(),
            ],
            'registration' => $registration ? [
                'status' => $registration->status,
                'people' => $registration->attendees_count,
                'refundsOpen' => Event::reunion()->refundsOpen(),
                'refundUntil' => Event::reunion()->refund_until?->format('Y-m-d'),
                'rejectedReason' => $registration->payments->first()?->status === 'rejected' ? $registration->payments->first()->reason : null,
            ] : null,
            'representative' => match (true) {
                $user->roles->where('role', 'batch_representative')->where('batch_id', $user->profile->batch_id)->isNotEmpty() => 'yes',
                ! $user->isApproved() => null,
                default => RepresentativeOffer::where('user_id', $user->id)->where('batch_id', $user->profile->batch_id)->value('status')
                    ?? (RepresentativeController::isFull($user->profile->batch_id) ? null : 'open'),
            },
            'questions' => $user->unreadNotifications->map(fn ($item) => ['id' => $item->id, 'text' => $item->data['text'], 'from' => $item->data['from']]),
            'requests' => ContactRequest::with('sender.profile.batch')
                ->where('to_user_id', $user->id)
                ->where('status', 'pending')
                ->get()
                ->filter(fn (ContactRequest $item) => $item->sender !== null)
                ->map(fn (ContactRequest $item) => [
                    'id' => $item->id,
                    'name' => $item->sender->profile->displayName(),
                    'year' => $item->sender->profile->batch->year,
                ])->values(),
        ]);
    }

    public function answerQuestion(Request $request, string $id): RedirectResponse
    {
        $data = $request->validate(['answer' => 'required|string|max:500']);
        $question = $request->user()->unreadNotifications()->findOrFail($id);

        DB::transaction(function () use ($question, $data) {
            $question->update(['data' => [...$question->data, 'answer' => $data['answer']]]);
            $question->markAsRead();
        });

        return back()->with('notice', __('Your answer has been sent.'));
    }

    /** The batch decides the price and who approves, so it is fixed once either has happened. */
    private function batchIsLocked(User $user): bool
    {
        return $user->isApproved()
            || $user->registrations()->whereIn('status', Registration::HOLDING)->exists();
    }
}
