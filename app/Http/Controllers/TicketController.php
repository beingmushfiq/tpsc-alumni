<?php

namespace App\Http\Controllers;

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Registration;
use App\Models\Ticket;
use App\Services\TicketService;
use App\Site\Modules;
use App\Site\SiteContent;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TicketController extends Controller
{
    public function index(Request $request, SiteContent $site, Modules $modules): Response
    {
        $registrations = $request->user()->registrations()
            ->with('event', 'attendees.validTicket', 'attendees.checkIn')
            ->where('status', 'confirmed')
            ->get()
            ->filter(fn (Registration $item) => $item->event->status === 'published' && ! $item->event->isOver() && $modules->allows($item->event->module(), $request->user()))
            ->sortBy(fn (Registration $item) => $item->event->starts_at ?? now()->addYears(5));

        return Inertia::render('tickets', [
            'ticket' => $site->get('messages')['ticket'],
            'year' => $request->user()->profile->batch->year,
            'tickets' => $registrations->flatMap(fn (Registration $item) => $item->attendees
                ->filter(fn (Attendee $attendee) => $attendee->validTicket !== null)
                ->map(fn (Attendee $attendee) => [
                    ...$attendee->only(['type', 'name', 'tshirt_size', 'food_choice']),
                    'id' => $attendee->validTicket->id,
                    'code' => $attendee->validTicket->code,
                    'used' => $attendee->checkIn !== null,
                    'event' => $item->event->slug === Event::REUNION ? null : ['title' => $item->event->title(), 'starts' => $item->event->starts_at?->toIso8601String(), 'venue' => $item->event->venue],
                ]))->values(),
        ]);
    }

    public function reissue(Request $request, int $id, TicketService $tickets): RedirectResponse
    {
        $ticket = Ticket::where('status', 'valid')
            ->whereHas('attendee.registration', fn ($query) => $query->where('user_id', $request->user()->id)->where('status', 'confirmed'))
            ->findOrFail($id);

        return $tickets->reissue($ticket)
            ? back()->with('notice', __('A new code is ready. The old one no longer works.'))
            : back()->with('notice', __('This ticket has already been used to enter.'));
    }
}
