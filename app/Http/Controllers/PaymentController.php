<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Payment;
use App\Models\Registration;
use App\Services\Sms\SmsSender;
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
            'prev' => $waiting->previousPageUrl(),
            'next' => $waiting->nextPageUrl(),
            'payments' => collect($waiting->items())->map(fn (Payment $payment) => [
                ...$payment->only(['id', 'method', 'transaction_id', 'sender_phone', 'amount']),
                'name' => $payment->registration->user->profile->displayName(),
                'year' => $payment->registration->user->profile->batch->year,
                'at' => $payment->created_at->toIso8601String(),
            ]),
        ]);
    }

    public function decide(Request $request, int $id, TicketService $tickets, SmsSender $sms): RedirectResponse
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
            $sms->send($registration->user->phone, __('Your reunion payment did not match: :reason. Please correct it at :url', [
                'reason' => $data['reason'],
                'url' => url('/me'),
            ]));
        }

        return back();
    }

    public function export(): StreamedResponse
    {
        return Csv::download(
            'payments.csv',
            ['Name', 'Batch', 'Amount', 'Method', 'Transaction ID', 'Sender', 'Status', 'Reason', 'Submitted'],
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
                $payment->created_at->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            ],
        );
    }
}
