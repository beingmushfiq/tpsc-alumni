<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Attendee;
use App\Models\Registration;
use App\Models\Ticket;
use App\Services\Sms\SmsSender;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TicketService
{
    public function __construct(private SmsSender $sms) {}

    /** Tickets exist only once the payment is confirmed and the batch has approved the member. */
    public function issueIfReady(Registration $registration): void
    {
        $issued = DB::transaction(function () use ($registration) {
            $registration = Registration::with('attendees', 'user.profile')->lockForUpdate()->find($registration->id);

            if ($registration->status !== 'confirmed' || ! $registration->user->isApproved()) {
                return false;
            }

            $missing = $registration->attendees->filter(fn (Attendee $attendee) => ! $attendee->tickets()->exists());
            $missing->each(fn (Attendee $attendee) => $this->create($attendee));

            return $missing->isNotEmpty();
        });

        if ($issued) {
            $this->sms->send(
                $registration->user->phone,
                __('Your reunion tickets are ready: :url', ['url' => url('/tickets')]),
            );
        }
    }

    /** Cancels the old code and gives a new one. Returns null when the person has already entered. */
    public function reissue(Ticket $ticket): ?Ticket
    {
        return DB::transaction(function () use ($ticket) {
            $attendee = Attendee::lockForUpdate()->find($ticket->attendee_id);

            if ($attendee->checkIn()->exists()) {
                return null;
            }

            $attendee->tickets()->where('status', 'valid')->update(['status' => 'void', 'voided_at' => now()]);
            $new = $this->create($attendee);
            ActivityLog::record('ticket.reissued', $new);

            return $new;
        });
    }

    private function create(Attendee $attendee): Ticket
    {
        return $attendee->tickets()->create([
            'code' => Str::random(26),
            'status' => 'valid',
            'issued_at' => now(),
        ]);
    }
}
