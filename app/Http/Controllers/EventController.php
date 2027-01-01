<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Attendee;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Registration;
use App\Models\Ticket;
use App\Services\Collect;
use App\Services\TicketService;
use App\Support\Csv;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Events other than the reunion: a talk, a picnic, a sports day. Free ones give tickets at once. */
class EventController extends Controller
{
    private const MANAGERS = ['event_manager', 'super_admin'];

    /** Guests one member can bring, when the event takes guests at all. */
    private const GUESTS = 4;

    public function index(Request $request): Response
    {
        $manager = $request->user()?->hasRole(...self::MANAGERS) ?? false;
        $events = Event::with('prices')->where('slug', '!=', Event::REUNION)->whereIn('status', $manager ? ['draft', 'published', 'finished', 'cancelled'] : ['published', 'finished'])
            ->orderByDesc('starts_at')->limit(60)->get();
        [$past, $coming] = $events->partition(fn (Event $event) => $event->isOver() || $event->status === 'cancelled');

        return Inertia::render('events/index', [
            'coming' => $coming->sortBy('starts_at')->map($this->line(...))->values(),
            'past' => $past->take(20)->map($this->line(...))->values(),
            'manager' => $manager,
        ]);
    }

    public function show(Request $request, int $id): Response
    {
        $user = $request->user();
        $manager = $user?->hasRole(...self::MANAGERS) ?? false;
        $event = $this->find($id)->load('prices');
        abort_if($event->status === 'draft' && ! $manager, 404);
        $registration = $user ? $this->mine($event, $user->id) : null;
        $rejected = $registration?->status === 'draft' ? $registration->payments()->latest('id')->where('status', 'rejected')->value('reason') : null;

        return Inertia::render('events/show', [
            'event' => [
                ...$this->line($event),
                'about' => $event->about,
                'ends' => $event->ends_at?->toIso8601String(),
                'closes' => $event->registration_closes_at?->toIso8601String(),
                'guest' => $event->priceFor('guest', 1947),
                'seats' => $event->seat_limit === null ? null : max(0, $event->seat_limit - $event->seatsTaken()),
                'open' => $event->isOpen() && ! $event->isOver() && ! $event->starts_at?->isPast(),
            ],
            'guests' => self::GUESTS,
            'numbers' => (object) Collect::numbers(),
            'name' => $user?->profile?->displayName(),
            'mine' => $registration ? [
                'status' => $registration->status,
                'people' => $registration->attendees->pluck('name'),
                'rejected' => $rejected,
                'refunds' => $event->refundsOpen(),
            ] : null,
            'mayJoin' => $user?->isApproved() ?? false,
            'manager' => $manager,
        ]);
    }

    public function register(Request $request, int $id, TicketService $tickets): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate(['guests' => 'present|array|max:'.self::GUESTS, 'guests.*' => 'required|string|max:150', 'total' => 'required|integer|min:0']);
        $event = $this->find($id);

        // Saves the people and says what they cost together. Runs with the event locked, so the last seat goes to one person.
        $save = function (string $status) use ($event, $user, $data) {
            $event = Event::with('prices')->lockForUpdate()->find($event->id);

            if (! $event->isOpen() || $event->isOver() || $event->starts_at?->isPast()) {
                throw ValidationException::withMessages(['guests' => __('Registration is closed.')]);
            }

            $own = (int) $event->priceFor('alumnus', $user->profile->batch->year);
            $guest = $event->priceFor('guest', 1947);

            if ($data['guests'] !== [] && $guest === null) {
                throw ValidationException::withMessages(['guests' => __('This event is for members only.')]);
            }

            $total = $own + count($data['guests']) * (int) $guest;

            if ($total !== (int) $data['total']) {
                throw ValidationException::withMessages(['total' => __('The price has changed. Please check the new total.')]);
            }

            if ($event->seat_limit !== null && $event->seatsTaken() + 1 + count($data['guests']) > $event->seat_limit) {
                throw ValidationException::withMessages(['guests' => __('There are not enough seats left.')]);
            }

            $registration = Registration::where('event_id', $event->id)->where('user_id', $user->id)->lockForUpdate()->first();

            if ($registration && $registration->status !== 'draft') {
                throw ValidationException::withMessages(['guests' => __('This registration can no longer be changed.')]);
            }

            $registration ??= Registration::create(['event_id' => $event->id, 'user_id' => $user->id, 'reference' => Registration::newReference()]);
            $registration->attendees()->delete();
            $registration->attendees()->create(['type' => 'alumnus', 'name' => $user->profile->displayName(), 'price' => $own]);
            collect($data['guests'])->each(fn (string $name) => $registration->attendees()->create(['type' => 'guest', 'name' => $name, 'price' => $guest]));
            $registration->update(['status' => $status, 'total_amount' => $total]);

            return $registration;
        };

        if ((int) $data['total'] === 0) {
            $tickets->issueIfReady(DB::transaction(fn () => $save('confirmed'), attempts: 3));

            return redirect("/events/{$id}")->with('notice', __('You are on the list. Your tickets are ready.'));
        }

        Collect::take($request, function () use ($save) {
            $registration = $save('submitted');

            return ['registration_id' => $registration->id, 'amount' => $registration->total_amount];
        });

        return redirect("/events/{$id}")->with('notice', __('Your registration is submitted.'));
    }

    /** Free places are given up at once. Money goes back through the treasurer. */
    public function cancel(Request $request, int $id): RedirectResponse
    {
        $event = $this->find($id);

        $notice = DB::transaction(function () use ($request, $event) {
            $registration = Registration::where('event_id', $event->id)->where('user_id', $request->user()->id)->lockForUpdate()->firstOrFail();
            $people = Attendee::where('registration_id', $registration->id)->lockForUpdate()->pluck('id');

            if (CheckIn::whereIn('attendee_id', $people)->lockForUpdate()->exists()) {
                throw ValidationException::withMessages(['cancel' => __('Someone has already entered with these tickets.')]);
            }

            if ($registration->payments()->doesntExist()) {
                Ticket::whereIn('attendee_id', $people)->delete();
                $registration->delete();

                return __('Your registration is removed.');
            }

            if ($registration->status !== 'confirmed') {
                throw ValidationException::withMessages(['cancel' => __('Your payment is still being checked. Ask again once it is confirmed.')]);
            }

            if (! $event->refundsOpen()) {
                throw ValidationException::withMessages(['cancel' => __('The last day for refunds has passed.')]);
            }

            $registration->update(['status' => 'cancelling']);
            ActivityLog::record('registration.cancelling', $registration);

            return __('The treasurer will return your money.');
        }, attempts: 3);

        return redirect("/events/{$id}")->with('notice', $notice);
    }

    public function form(?int $id = null): Response
    {
        $event = $id ? $this->find($id)->load('prices') : null;
        $local = fn (?Carbon $moment, string $format) => $moment?->timezone('Asia/Dhaka')->format($format);

        return Inertia::render('events/form', [
            'event' => $event ? [
                ...$event->only(['id', 'title_bn', 'title_en', 'about', 'venue', 'seat_limit', 'status']),
                'starts' => $local($event->starts_at, 'Y-m-d\TH:i'),
                'ends' => $local($event->ends_at, 'Y-m-d\TH:i'),
                'closes' => $local($event->registration_closes_at, 'Y-m-d'),
                'refund_until' => $event->refund_until?->format('Y-m-d'),
                'price' => $event->priceFor('alumnus', 1947),
                'guest' => $event->priceFor('guest', 1947),
                'people' => $event->seatsTaken(),
            ] : null,
        ]);
    }

    public function save(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'id' => 'nullable|integer',
            'title_bn' => 'required|string|max:200',
            'title_en' => 'nullable|string|max:200',
            'about' => 'nullable|string|max:6000',
            'venue' => 'nullable|string|max:200',
            'starts' => 'required|date_format:Y-m-d\TH:i',
            'ends' => 'nullable|date_format:Y-m-d\TH:i|after:starts',
            'closes' => 'nullable|date_format:Y-m-d',
            'refund_until' => 'nullable|date_format:Y-m-d',
            'seat_limit' => 'nullable|integer|min:1|max:100000',
            'price' => 'required|integer|min:0|max:1000000',
            'guest' => 'nullable|integer|min:0|max:1000000',
            'status' => ['required', Rule::in(['draft', 'published', 'finished', 'cancelled'])],
        ]);
        $moment = fn (?string $typed) => $typed ? Carbon::createFromFormat('Y-m-d\TH:i', $typed, 'Asia/Dhaka')->utc() : null;

        $event = DB::transaction(function () use ($data, $moment) {
            $event = isset($data['id']) ? Event::where('slug', '!=', Event::REUNION)->lockForUpdate()->findOrFail($data['id']) : new Event(['slug' => 'event-'.Str::lower(Str::random(12))]);
            $event->fill([
                ...collect($data)->only(['title_bn', 'about', 'venue', 'refund_until', 'seat_limit', 'status']),
                'title_en' => $data['title_en'] ?? $data['title_bn'],
                'starts_at' => $moment($data['starts']),
                'ends_at' => $moment($data['ends'] ?? null),
                'registration_closes_at' => isset($data['closes']) ? Carbon::parse($data['closes'], 'Asia/Dhaka')->endOfDay()->utc() : null,
            ])->save();
            // People who have registered keep the price they saw: it is stored with their names.
            $event->prices()->delete();
            $event->prices()->create(['attendee_type' => 'alumnus', 'amount' => $data['price']]);
            isset($data['guest']) && $event->prices()->create(['attendee_type' => 'guest', 'amount' => $data['guest']]);
            ActivityLog::record('event.saved', $event, $data);

            return $event;
        });

        return redirect("/events/{$event->id}")->with('notice', __('Saved.'));
    }

    public function export(int $id): StreamedResponse
    {
        $event = $this->find($id);

        return Csv::download(
            "event-{$id}-people.csv",
            ['Reference', 'Status', 'Batch', 'Member', 'Phone', 'Person', 'Type', 'Price', 'Entered'],
            Attendee::with('registration.user.profile.batch', 'checkIn')->whereHas('registration', fn ($query) => $query->where('event_id', $event->id)),
            fn (Attendee $attendee) => [
                $attendee->registration->reference,
                $attendee->registration->status,
                $attendee->registration->user->profile->batch->year,
                $attendee->registration->user->profile->displayName(),
                $attendee->registration->user->phone,
                $attendee->name,
                $attendee->type,
                $attendee->price,
                $attendee->checkIn?->scanned_at->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            ],
        );
    }

    private function find(int $id): Event
    {
        return Event::where('slug', '!=', Event::REUNION)->findOrFail($id);
    }

    private function mine(Event $event, int $userId): ?Registration
    {
        return Registration::with('attendees')->where('event_id', $event->id)->where('user_id', $userId)->first();
    }

    /** @return array<string, mixed> */
    private function line(Event $event): array
    {
        return [
            ...$event->only(['id', 'venue', 'status']),
            'title' => $event->title(),
            'starts' => $event->starts_at?->toIso8601String(),
            'price' => $event->priceFor('alumnus', 1947),
        ];
    }
}
