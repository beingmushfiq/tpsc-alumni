<?php

namespace App\Services;

use App\Models\Attendee;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Registration;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class GateService
{
    /**
     * Lets a ticket in once. The attendee row is locked, and the database also refuses a second
     * check-in for the same ticket or person, so two gates scanning together cannot both succeed.
     *
     * @return array{result: string, attendee?: array<string, mixed>, check_in?: array<string, mixed>}
     */
    public function scan(Event $event, string $code, string $gate, User $volunteer, string $scanKey): array
    {
        return DB::transaction(function () use ($event, $code, $gate, $volunteer, $scanKey) {
            // Compared as bytes: the database ignores letter case, but a code must match exactly.
            $ticket = Ticket::whereRaw('code = BINARY ?', [$code])->first();

            if (! $ticket) {
                return ['result' => 'unknown'];
            }

            $attendee = Attendee::with('registration.user.profile.batch')->lockForUpdate()->find($ticket->attendee_id);
            // Locking reads see what another phone has just saved; ordinary ones may still show the state from before the wait.
            $registration = Registration::sharedLock()->find($attendee->registration_id);
            $ticket = Ticket::sharedLock()->find($ticket->id);

            if ($registration->event_id !== $event->id) {
                return ['result' => 'unknown'];
            }

            $checkIn = $attendee->checkIn()->lockForUpdate()->first();

            if ($checkIn) {
                $isResend = $checkIn->scan_key === $scanKey && $checkIn->ticket_id === $ticket->id;

                return $this->answer($isResend ? 'ok' : 'used', $attendee, $checkIn);
            }

            if ($ticket->status !== 'valid' || $registration->status !== 'confirmed') {
                return $this->answer('void', $attendee);
            }

            $checkIn = CheckIn::create([
                'ticket_id' => $ticket->id,
                'attendee_id' => $attendee->id,
                'gate' => $gate,
                'scanned_by' => $volunteer->id,
                'scanned_at' => now(),
                'scan_key' => $scanKey,
            ]);

            return $this->answer('ok', $attendee, $checkIn);
        }, attempts: 3);
    }

    /** @return array<string, mixed> */
    private function answer(string $result, Attendee $attendee, ?CheckIn $checkIn = null): array
    {
        return [
            'result' => $result,
            'attendee' => self::describe($attendee),
            'check_in' => $checkIn ? [
                'id' => $checkIn->id,
                'gate' => $checkIn->gate,
                'at' => $checkIn->scanned_at->toIso8601String(),
            ] : null,
        ];
    }

    /** @return array<string, mixed> */
    public static function describe(Attendee $attendee): array
    {
        $profile = $attendee->registration->user->profile;

        return [
            'name' => $attendee->name,
            'type' => $attendee->type,
            'batch' => $profile->batch->year,
            'member' => $profile->displayName(),
            'tshirt' => $attendee->tshirt_size,
            'food' => $attendee->food_choice,
        ];
    }
}
