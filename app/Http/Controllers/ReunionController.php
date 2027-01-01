<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Attendee;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Registration;
use App\Services\Collect;
use App\Services\TicketService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ReunionController extends Controller
{
    public const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

    public const FOODS = ['regular', 'no_beef', 'vegetarian'];

    public function edit(Request $request): Response|RedirectResponse
    {
        $event = Event::reunion()->load('prices');
        $user = $request->user();
        $registration = $this->registrationOf($request, $event);

        if ($registration && $registration->status !== 'draft') {
            return redirect('/me');
        }

        $year = $user->profile->batch->year;

        return Inertia::render('reunion/family', [
            'open' => $event->isOpen(),
            'people' => $registration?->attendees->map->only(['type', 'name', 'tshirt_size', 'food_choice'])->values()
                ?? [['type' => 'alumnus', 'name' => $user->profile->displayName(), 'tshirt_size' => 'M', 'food_choice' => 'regular']],
            'prices' => $event->pricesReadyFor($year)
                ? collect(Event::TYPES)->mapWithKeys(fn (string $type) => [$type => $event->priceFor($type, $year)])
                : null,
            'limits' => config('reunion.limits'),
            'sizes' => self::SIZES,
            'foods' => self::FOODS,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $event = Event::reunion();
        $this->ensureOpen($event);

        $data = $request->validate([
            'people' => 'required|array|min:1|max:20',
            'people.*.type' => ['required', Rule::in(Event::TYPES)],
            'people.*.name' => 'required|string|max:150',
            'people.*.tshirt_size' => ['required', Rule::in(self::SIZES)],
            'people.*.food_choice' => ['required', Rule::in(self::FOODS)],
        ]);

        $counts = collect($data['people'])->countBy('type');

        if ($counts->get('alumnus') !== 1 || collect(config('reunion.limits'))->contains(fn (int $limit, string $type) => $counts->get($type, 0) > $limit)) {
            throw ValidationException::withMessages(['people' => __('Too many people for one registration.')]);
        }

        DB::transaction(function () use ($request, $event, $data) {
            $registration = Registration::firstOrCreate(
                ['event_id' => $event->id, 'user_id' => $request->user()->id],
                ['reference' => Registration::newReference()],
            );
            $registration = Registration::lockForUpdate()->find($registration->id);
            $this->ensureDraft($registration);

            $registration->attendees()->delete();
            $registration->attendees()->createMany(array_map(fn (array $person) => [...$person, 'price' => 0], $data['people']));
        });

        return redirect('/reunion/payment');
    }

    public function payment(Request $request): Response|RedirectResponse
    {
        $event = Event::reunion()->load('prices');
        $registration = $this->registrationOf($request, $event);

        if (! $registration) {
            return redirect('/reunion/register');
        }

        if ($registration->status !== 'draft') {
            return redirect('/me');
        }

        $year = $request->user()->profile->batch->year;
        $numbers = Collect::numbers();
        $ready = $event->pricesReadyFor($year) && $numbers !== [];

        return Inertia::render('reunion/payment', [
            'open' => $event->isOpen(),
            'ready' => $ready,
            'total' => $ready ? $this->total($registration, $event, $year) : null,
            'numbers' => (object) $numbers,
            'people' => $registration->attendees->count(),
            'reference' => $registration->reference,
        ]);
    }

    public function pay(Request $request): RedirectResponse
    {
        $event = Event::reunion();
        $this->ensureOpen($event);

        $shown = (int) $request->validate(['total' => 'required|integer'])['total'];

        Collect::take($request, function () use ($request, $event, $shown) {
            // Locking the event keeps two people from taking the last seat together.
            $event = Event::with('prices')->lockForUpdate()->find($event->id);
            $registration = Registration::with('attendees')
                ->where('event_id', $event->id)
                ->where('user_id', $request->user()->id)
                ->lockForUpdate()
                ->firstOrFail();
            $this->ensureDraft($registration);

            $year = $request->user()->profile->batch->year;

            if (! $event->pricesReadyFor($year)) {
                throw ValidationException::withMessages(['total' => __('Ticket prices are not set yet.')]);
            }

            $total = $this->total($registration, $event, $year);

            if ($total !== $shown) {
                throw ValidationException::withMessages(['total' => __('The price has changed. Please check the new total.')]);
            }

            if ($event->seat_limit !== null && $event->seatsTaken() + $registration->attendees->count() > $event->seat_limit) {
                throw ValidationException::withMessages(['total' => __('There are not enough seats left.')]);
            }

            $registration->attendees->each(fn (Attendee $attendee) => $attendee->update(['price' => $event->priceFor($attendee->type, $year)]));
            $registration->update(['status' => 'submitted', 'total_amount' => $total]);

            return ['registration_id' => $registration->id, 'amount' => $total];
        });

        return redirect('/me')->with('notice', __('Your registration is submitted.'));
    }

    /** Asking for the money back. A draft has nothing to return, so it is simply removed. */
    public function cancel(Request $request): RedirectResponse
    {
        $event = Event::reunion();

        $notice = DB::transaction(function () use ($request, $event) {
            $registration = Registration::query()
                ->where('event_id', $event->id)
                ->where('user_id', $request->user()->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($registration->status === 'draft' && $registration->payments()->doesntExist()) {
                $registration->attendees()->delete();
                $registration->delete();

                return __('Your registration is removed.');
            }

            if ($registration->status !== 'confirmed') {
                throw ValidationException::withMessages(['cancel' => __('Your payment is still being checked. Ask again once it is confirmed.')]);
            }

            if (! $event->refundsOpen()) {
                throw ValidationException::withMessages(['cancel' => __('The last day for refunds has passed.')]);
            }

            // A gate locks the same rows, so nobody can enter while this is being decided.
            $people = Attendee::where('registration_id', $registration->id)->lockForUpdate()->pluck('id');

            if (CheckIn::whereIn('attendee_id', $people)->lockForUpdate()->exists()) {
                throw ValidationException::withMessages(['cancel' => __('Someone has already entered with these tickets.')]);
            }

            // Tickets are refused at the gate from this moment, before the money goes back.
            $registration->update(['status' => 'cancelling']);
            ActivityLog::record('registration.cancelling', $registration);

            return __('The treasurer will return your money.');
        }, attempts: 3);

        return redirect('/me')->with('notice', $notice);
    }

    /** Changing one's mind before the treasurer has sent the money back. */
    public function keep(Request $request, TicketService $tickets): RedirectResponse
    {
        $registration = $request->user()->registrations()->where('event_id', Event::reunion()->id)->firstOrFail();

        // One conditional update, so it cannot cross with the treasurer returning the money.
        if (Registration::whereKey($registration->id)->where('status', 'cancelling')->update(['status' => 'confirmed']) === 0) {
            throw ValidationException::withMessages(['cancel' => __('The money has already been returned.')]);
        }

        $tickets->issueIfReady($registration->fresh());

        return redirect('/me')->with('notice', __('Your tickets work again.'));
    }

    private function registrationOf(Request $request, Event $event): ?Registration
    {
        return Registration::with('attendees')->where('event_id', $event->id)->where('user_id', $request->user()->id)->first();
    }

    private function total(Registration $registration, Event $event, int $year): int
    {
        return $registration->attendees->sum(fn (Attendee $attendee) => $event->priceFor($attendee->type, $year));
    }

    private function ensureOpen(Event $event): void
    {
        if (! $event->isOpen()) {
            throw ValidationException::withMessages(['people' => __('Registration is closed.')]);
        }
    }

    private function ensureDraft(Registration $registration): void
    {
        if ($registration->status !== 'draft') {
            throw ValidationException::withMessages(['people' => __('This registration can no longer be changed.')]);
        }
    }
}
