<?php

namespace App\Services;

use App\Models\BloodRequest;
use App\Models\BloodResponse;
use App\Models\DonorProfile;
use App\Services\Sms\MemberSms;

/** Tells the right donors about a request, without wearing them out. */
class BloodAlerts
{
    public function __construct(private MemberSms $sms) {}

    /** Marks who is asked. Runs with the request, so its list is complete before any SMS leaves. */
    public function choose(BloodRequest $request): void
    {
        $tired = BloodResponse::where('created_at', '>', now()->subDay())->groupBy('donor_id')->havingRaw('COUNT(*) >= 2')->pluck('donor_id');

        DonorProfile::ready()
            ->where('blood_group', $request->blood_group)
            ->where('district', $request->district)
            ->where('user_id', '!=', $request->user_id)
            ->whereNotIn('user_id', $tired)
            // People from the same area first, then those who gave longest ago.
            ->orderByRaw('(area IS NOT NULL AND area = ?) DESC', [(string) $request->area])
            ->orderBy('last_donated_on')
            ->inRandomOrder()
            ->limit(config('community.blood.sms_limit'))
            ->pluck('user_id')
            ->each(fn (int $id) => BloodResponse::create(['blood_request_id' => $request->id, 'donor_id' => $id, 'status' => 'alerted']));
    }

    public function send(BloodRequest $request): void
    {
        $request->responses()->where('status', 'alerted')->with('donor.profile')->get()->each(fn (BloodResponse $response) => $this->sms->send(
            $response->donor,
            'blood',
            ['group' => $request->blood_group, 'hospital' => $request->hospital, 'url' => url('/blood')],
        ));
    }
}
