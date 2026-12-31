<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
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
    public function index(): Response
    {
        $waiting = Payment::where('status', 'submitted')->with('registration.user.profile.batch')->orderBy('id')->paginate(50);

        return Inertia::render('money', [
            'count' => $waiting->total(),
            'sum' => (int) Payment::where('status', 'submitted')->sum('amount'),
            'confirmed' => (int) Payment::where('status', 'confirmed')->sum('amount'),
            'refunds' => Payment::where('status', 'confirmed')
                ->whereHas('registration', fn ($query) => $query->where('status', 'cancelling'))
                ->with('registration.user.profile.batch')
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
            'name' => $payment->registration->user->profile->displayName(),
            'year' => $payment->registration->user->profile->batch->year,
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

        $registration = DB::transaction(function () use ($request, $id, $data) {
            $payment = Payment::where('status', 'submitted')->whereNotNull('registration_id')->lockForUpdate()->findOrFail($id);
            $registration = Registration::with('user')->lockForUpdate()->find($payment->registration_id);

            $payment->update([
                'status' => $data['decision'],
                'reason' => $data['reason'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);
            // A rejected registration reopens, so the member can correct the ID and send it again.
            $registration->update(['status' => $data['decision'] === 'confirmed' ? 'confirmed' : 'draft']);
            ActivityLog::record("payment.{$data['decision']}", $payment, $payment->only(['amount', 'method', 'transaction_id', 'reason']));

            return $registration;
        });

        if ($data['decision'] === 'confirmed') {
            $tickets->issueIfReady($registration);
        } else {
            $sms->send($registration->user, 'payment', ['reason' => $data['reason'], 'url' => url('/me')]);
        }

        return back();
    }

    public function export(): StreamedResponse
    {
        return Csv::download(
            'payments.csv',
            ['Name', 'Batch', 'Amount', 'Method', 'Transaction ID', 'Sender', 'Status', 'Reason', 'Refund ID', 'Submitted'],
            Payment::whereNotNull('registration_id')->with('registration.user.profile.batch'),
            fn (Payment $payment) => [
                $payment->registration->user->profile->displayName(),
                $payment->registration->user->profile->batch->year,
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
