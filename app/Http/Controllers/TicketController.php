<?php

namespace App\Http\Controllers;

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Ticket;
use App\Services\TicketService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TicketController extends Controller
{
    public function index(Request $request): Response
    {
        $registration = $request->user()->registrations()
            ->with('attendees.validTicket', 'attendees.checkIn')
            ->where('event_id', Event::reunion()->id)
            ->first();

        return Inertia::render('tickets', [
            'year' => $request->user()->profile->batch->year,
            'tickets' => ($registration?->attendees ?? collect())
                ->filter(fn (Attendee $attendee) => $attendee->validTicket !== null)
                ->map(fn (Attendee $attendee) => [
                    ...$attendee->only(['type', 'name', 'tshirt_size', 'food_choice']),
                    'id' => $attendee->validTicket->id,
                    'code' => $attendee->validTicket->code,
                    'used' => $attendee->checkIn !== null,
                ])->values(),
        ]);
    }

    public function reissue(Request $request, int $id, TicketService $tickets): RedirectResponse
    {
        $ticket = Ticket::where('status', 'valid')
            ->whereHas('attendee.registration', fn ($query) => $query->where('user_id', $request->user()->id))
            ->findOrFail($id);

        return $tickets->reissue($ticket)
            ? back()->with('notice', __('A new code is ready. The old one no longer works.'))
            : back()->with('notice', __('This ticket has already been used to enter.'));
    }
}
