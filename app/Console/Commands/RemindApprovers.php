<?php

namespace App\Console\Commands;

use App\Models\Profile;
use App\Models\RoleAssignment;
use App\Services\Sms\MemberSms;
use Illuminate\Console\Command;

/**
 * Tells batch representatives that classmates are waiting. At most one SMS a day, and only when
 * someone new has joined or the last SMS was three days ago. Super admins hear about the batches
 * that have no representative.
 */
class RemindApprovers extends Command
{
    protected $signature = 'members:remind';

    protected $description = 'Send an SMS to everyone who has members to approve';

    public function handle(MemberSms $sms): void
    {
        $roles = RoleAssignment::with('user.profile')
            ->whereIn('role', ['batch_representative', 'super_admin'])
            ->whereHas('user', fn ($query) => $query->where('status', 'active'))
            ->get();
        $covered = $roles->where('role', 'batch_representative')->pluck('batch_id')->unique();

        foreach ($roles as $role) {
            $waiting = Profile::where('approval', 'pending')->whereHas('user')->where('user_id', '!=', $role->user_id)
                ->when(
                    $role->role === 'super_admin',
                    fn ($query) => $query->whereNotIn('batch_id', $covered),
                    fn ($query) => $query->where('batch_id', $role->batch_id),
                )
                ->pluck('created_at');
            $last = $role->alerted_at;

            if ($waiting->isEmpty() || ($last?->isAfter(now()->subDays(3)->addHour()) && $waiting->max() <= $last)) {
                continue;
            }

            $sms->send($role->user, 'waiting', ['count' => $waiting->count(), 'url' => url('/approvals')]);
            $role->forceFill(['alerted_at' => now()])->save();
        }
    }
}
