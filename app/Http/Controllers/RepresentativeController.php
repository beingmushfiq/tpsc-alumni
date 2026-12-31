<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Batch;
use App\Models\RepresentativeOffer;
use App\Models\RoleAssignment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Members offer to represent their batch, and a super admin confirms one or two for each. */
class RepresentativeController extends Controller
{
    public const PER_BATCH = 2;

    public function offer(Request $request): RedirectResponse
    {
        $user = $request->user();
        $batchId = $user->profile->batch_id;

        if (self::isFull($batchId)) {
            throw ValidationException::withMessages(['offer' => __('Your batch already has two representatives.')]);
        }

        RepresentativeOffer::firstOrCreate(['user_id' => $user->id, 'batch_id' => $batchId]);

        return back()->with('notice', __('Thank you. An admin will confirm it.'));
    }

    public function decide(Request $request, int $id): RedirectResponse
    {
        $status = $request->validate(['status' => ['required', Rule::in(['accepted', 'declined'])]])['status'];

        DB::transaction(function () use ($request, $id, $status) {
            $offer = RepresentativeOffer::with('user.profile')->where('status', 'pending')->lockForUpdate()->findOrFail($id);
            // Locking the batch keeps two admins from confirming a third person together.
            Batch::lockForUpdate()->find($offer->batch_id);

            if ($status === 'accepted') {
                if (self::isFull($offer->batch_id)) {
                    throw ValidationException::withMessages(['offer' => __('This batch already has two representatives.')]);
                }

                if ($offer->user?->profile?->batch_id !== $offer->batch_id || ! $offer->user->isApproved()) {
                    throw ValidationException::withMessages(['offer' => __('This person is no longer an approved member of that batch.')]);
                }

                RoleAssignment::firstOrCreate(
                    ['user_id' => $offer->user_id, 'role' => 'batch_representative', 'batch_id' => $offer->batch_id],
                    ['granted_by' => $request->user()->id],
                );
            }

            $offer->update(['status' => $status, 'decided_by' => $request->user()->id]);
            ActivityLog::record("representative.{$status}", $offer);
        });

        return back()->with('notice', __('Saved.'));
    }

    public static function isFull(int $batchId): bool
    {
        return RoleAssignment::where('role', 'batch_representative')->where('batch_id', $batchId)->count() >= self::PER_BATCH;
    }
}
