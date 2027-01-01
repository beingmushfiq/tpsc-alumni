<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Event;
use App\Models\Membership;
use App\Models\Payment;
use App\Models\Registration;
use App\Models\Ticket;
use App\Services\Sms\MemberSms;
use App\Services\TicketService;
use App\Support\Csv;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PaymentController extends Controller
{
    private const WITH = ['user.profile.batch', 'registration.event', 'donation.fund', 'membership', 'enrolment.course'];

    public function index(): Response
    {
        $waiting = Payment::where('status', 'submitted')->with(self::WITH)->orderBy('id')->paginate(50);

        return Inertia::render('money', [
            'count' => $waiting->total(),
            'sum' => (int) Payment::where('status', 'submitted')->sum('amount'),
            'confirmed' => (int) Payment::where('status', 'confirmed')->sum('amount'),
            'refunds' => Payment::where('status', 'confirmed')
                ->whereHas('registration', fn ($query) => $query->where('status', 'cancelling'))
                ->with(self::WITH)
                ->orderBy('id')
                ->get()
                ->map($this->row(...)),
            'prev' => $waiting->previousPageUrl(),
            'next' => $waiting->nextPageUrl(),
            'payments' => collect($waiting->items())->map($this->row(...)),
        ]);
    }

    /** @return array<string, mixed> */
    private function row(Payment $payment): array
    {
        return [
            ...$payment->only(['id', 'method', 'transaction_id', 'sender_phone', 'amount']),
            'name' => $payment->payer(),
            'year' => $payment->user?->profile->batch->year,
            'for' => $payment->purpose(),
            'at' => $payment->created_at->toIso8601String(),
        ];
    }

    /** The money has been sent back by hand. The tickets stop working for good. */
    public function refund(Request $request, int $id, MemberSms $sms): RedirectResponse
    {
        $data = $request->validate(['refund_reference' => ['required', 'string', 'regex:/^[A-Za-z0-9]{6,20}$/']]);

        [$registration, $amount] = DB::transaction(function () use ($request, $id, $data) {
            $payment = Payment::where('status', 'confirmed')->lockForUpdate()->findOrFail($id);
            $registration = Registration::with('attendees', 'user.profile')->where('status', 'cancelling')->lockForUpdate()->findOrFail($payment->registration_id);

            $payment->update([
                'status' => 'refunded',
                'refund_reference' => strtoupper($data['refund_reference']),
                'refunded_by' => $request->user()->id,
                'refunded_at' => now(),
            ]);
            $registration->update(['status' => 'cancelled']);
            Ticket::whereIn('attendee_id', $registration->attendees->pluck('id'))->where('status', 'valid')->update(['status' => 'void', 'voided_at' => now()]);
            ActivityLog::record('payment.refunded', $payment, $payment->only(['amount', 'method', 'refund_reference']));

            return [$registration, $payment->amount];
        });

        $sms->send($registration->user, 'refunded', ['amount' => $amount]);

        return back()->with('notice', __('Saved.'));
    }

    public function decide(Request $request, int $id, TicketService $tickets, MemberSms $sms): RedirectResponse
    {
        $data = $request->validate([
            'decision' => ['required', Rule::in(['confirmed', 'rejected'])],
            'reason' => 'required_if:decision,rejected|nullable|string|max:300',
        ]);

        $payment = DB::transaction(function () use ($request, $id, $data) {
            $payment = Payment::where('status', 'submitted')->lockForUpdate()->findOrFail($id);
            $payment->update([
                'status' => $data['decision'],
                'reason' => $data['reason'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);
            $this->settle($payment, $data['decision'] === 'confirmed');
            ActivityLog::record("payment.{$data['decision']}", $payment, $payment->only(['amount', 'method', 'transaction_id', 'reason']));

            return $payment;
        });

        if ($data['decision'] === 'confirmed' && $payment->registration) {
            $tickets->issueIfReady($payment->registration);
        } elseif ($data['decision'] === 'rejected' && $payment->user) {
            $sms->send($payment->user, 'payment', ['reason' => $data['reason'], 'url' => url($this->placeOf($payment))]);
        }

        return back();
    }

    /** What follows for the thing that was paid for. A refusal leaves it open, so the ID can be corrected and sent again. */
    private function settle(Payment $payment, bool $confirmed): void
    {
        match (true) {
            $payment->registration_id !== null => $payment->registration()->lockForUpdate()->first()->update(['status' => $confirmed ? 'confirmed' : 'draft']),
            $payment->membership_id !== null => $confirmed ? $this->startMembership($payment->membership()->lockForUpdate()->first()) : $payment->membership->update(['status' => 'cancelled']),
            $payment->enrolment_id !== null => $confirmed ? $payment->enrolment->update(['status' => 'enrolled']) : null,
            default => null,
        };
    }

    /** A year bought early is added after the one still running. */
    private function startMembership(Membership $membership): void
    {
        $today = now('Asia/Dhaka')->startOfDay();
        $running = Membership::current($membership->user);
        $start = $running?->ends_on && $running->ends_on->gte($today) ? $running->ends_on->copy()->addDay() : $today;
        $membership->update([
            'status' => 'active',
            'starts_on' => $start->format('Y-m-d'),
            'ends_on' => $membership->plan === 'annual' ? $start->copy()->addYear()->subDay()->format('Y-m-d') : null,
        ]);
    }

    private function placeOf(Payment $payment): string
    {
        return match (true) {
            $payment->donation_id !== null => "/giving/{$payment->donation->fund_id}",
            $payment->membership_id !== null => '/membership',
            $payment->enrolment_id !== null => "/clubs/{$payment->enrolment->course->club->slug}",
            $payment->registration->event->slug !== Event::REUNION => "/events/{$payment->registration->event_id}",
            default => '/me',
        };
    }

    public function export(): StreamedResponse
    {
        return Csv::download(
            'payments.csv',
            ['Name', 'Batch', 'For', 'Amount', 'Method', 'Transaction ID', 'Sender', 'Status', 'Reason', 'Refund ID', 'Submitted'],
            Payment::with(self::WITH),
            fn (Payment $payment) => [
                $payment->payer(),
                $payment->user?->profile->batch->year,
                $payment->purpose()['bn'],
                $payment->amount,
                $payment->method,
                $payment->transaction_id,
                $payment->sender_phone,
                $payment->status,
                $payment->reason,
                $payment->refund_reference,
                $payment->created_at->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            ],
        );
    }
}
