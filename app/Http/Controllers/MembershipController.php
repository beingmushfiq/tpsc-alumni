<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Membership;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use App\Services\Collect;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Paid membership, by the year or for life. Being a member of the site stays free for every alumnus. */
class MembershipController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user();
        $current = Membership::current($user);
        $last = Payment::where('user_id', $user->id)->whereNotNull('membership_id')->latest('id')->first();

        return Inertia::render('membership', [
            'fees' => $this->fees(),
            'current' => $current ? [...$current->only(['plan']), 'until' => Membership::where('user_id', $user->id)->where('status', 'active')->max('ends_on')] : null,
            'checking' => $last?->status === 'submitted',
            'rejected' => $last?->status === 'rejected' ? $last->reason : null,
            'numbers' => (object) Collect::numbers(),
        ]);
    }

    public function buy(Request $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate(['plan' => ['required', Rule::in(Membership::PLANS)], 'amount' => 'required|integer']);

        Collect::take($request, function () use ($user, $data) {
            // One locked row per member keeps two quick taps from buying twice.
            User::lockForUpdate()->find($user->id);
            $fee = $this->fees()[$data['plan']];

            if ($fee === null || $fee !== (int) $data['amount']) {
                throw ValidationException::withMessages(['plan' => __('The price has changed. Please check the new total.')]);
            }

            if (Membership::current($user)?->plan === 'lifetime') {
                throw ValidationException::withMessages(['plan' => __('You are already a lifetime member.')]);
            }

            if (Membership::where('user_id', $user->id)->where('status', 'awaiting_payment')->exists()) {
                throw ValidationException::withMessages(['plan' => __('The treasurer is still checking your last payment.')]);
            }

            return ['membership_id' => Membership::create(['user_id' => $user->id, 'plan' => $data['plan'], 'amount' => $fee])->id, 'amount' => $fee];
        });

        return back()->with('notice', __('The treasurer will check your payment.'));
    }

    public function saveFees(Request $request): RedirectResponse
    {
        $data = $request->validate(['annual' => 'nullable|integer|min:1|max:1000000', 'lifetime' => 'nullable|integer|min:1|max:1000000']);

        foreach (Membership::PLANS as $plan) {
            Setting::put("membership_{$plan}", isset($data[$plan]) ? (int) $data[$plan] : null);
        }

        ActivityLog::record('membership.fees', null, $data);

        return back()->with('notice', __('Saved.'));
    }

    /** @return array{annual: int|null, lifetime: int|null} */
    private function fees(): array
    {
        return ['annual' => Setting::read('membership_annual'), 'lifetime' => Setting::read('membership_lifetime')];
    }
}
