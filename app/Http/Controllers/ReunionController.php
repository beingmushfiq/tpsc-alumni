<?php

namespace App\Http\Controllers;

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Payment;
use App\Models\Registration;
use App\Models\Setting;
use App\Support\Phone;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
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
                ['reference' => $this->newReference()],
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
        $numbers = array_filter(['bkash' => Setting::read('bkash_number'), 'nagad' => Setting::read('nagad_number')]);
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

        $data = $request->validate([
            'method' => ['required', Rule::in(['bkash', 'nagad'])],
            'transaction_id' => ['required', 'string', 'regex:/^[A-Za-z0-9]{6,20}$/'],
            'sender_phone' => 'required|string|max:30',
            'total' => 'required|integer',
        ]);
        $sender = Phone::normalize($data['sender_phone'])
            ?? throw ValidationException::withMessages(['sender_phone' => __('Enter a correct mobile number.')]);

        if (! Setting::read($data['method'].'_number')) {
            throw ValidationException::withMessages(['method' => __('This payment method is not available.')]);
        }

        try {
            DB::transaction(function () use ($request, $event, $data, $sender) {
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

                if ($total !== (int) $data['total']) {
                    throw ValidationException::withMessages(['total' => __('The price has changed. Please check the new total.')]);
                }

                if ($event->seat_limit !== null && $event->seatsTaken() + $registration->attendees->count() > $event->seat_limit) {
                    throw ValidationException::withMessages(['total' => __('There are not enough seats left.')]);
                }

                $registration->attendees->each(fn (Attendee $attendee) => $attendee->update(['price' => $event->priceFor($attendee->type, $year)]));

                Payment::create([
                    'user_id' => $request->user()->id,
                    'registration_id' => $registration->id,
                    'method' => $data['method'],
                    'transaction_id' => strtoupper($data['transaction_id']),
                    'sender_phone' => $sender,
                    'amount' => $total,
                ]);
                $registration->update(['status' => 'submitted', 'total_amount' => $total]);
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['transaction_id' => __('This transaction ID has already been used. Please check it again.')]);
        }

        return redirect('/me')->with('notice', __('Your registration is submitted.'));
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

    private function newReference(): string
    {
        do {
            $reference = 'TP'.strtoupper(Str::random(8));
        } while (Registration::where('reference', $reference)->exists());

        return $reference;
    }
}
