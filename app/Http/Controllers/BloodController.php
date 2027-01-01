<?php

namespace App\Http\Controllers;

use App\Models\BloodRequest;
use App\Models\BloodResponse;
use App\Models\DonorProfile;
use App\Services\BloodAlerts;
use App\Services\Sms\MemberSms;
use App\Support\Phone;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Requests for blood. Donors stay unknown until they agree, and then only the person who asked sees them. */
class BloodController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $donor = DonorProfile::find($user->id);

        return Inertia::render('blood/index', [
            'districts' => config('community.districts'),
            'donor' => $donor ? [
                ...$donor->only(['blood_group', 'district', 'is_available']),
                'restsUntil' => $donor->restsUntil()?->format('Y-m-d'),
            ] : null,
            'requests' => BloodRequest::open()->with('responses')->where('user_id', '!=', $user->id)->orderBy('needed_by')->limit(100)->get()
                ->map(function (BloodRequest $item) use ($user, $donor) {
                    $mine = $item->responses->firstWhere('donor_id', $user->id)?->status;

                    return [
                        ...$this->facts($item),
                        'match' => $donor?->blood_group === $item->blood_group,
                        'mine' => $mine,
                        'phone' => in_array($mine, ['accepted', 'donated'], true) ? $item->contact_phone : null,
                    ];
                })
                ->sortByDesc(fn (array $item) => [$item['mine'] === 'accepted', $item['mine'] === 'alerted', $item['match']])
                ->values(),
            // Donors' numbers are of no use, and no business of anyone's, long after the day.
            'own' => BloodRequest::where('user_id', $user->id)->where('needed_by', '>', now()->subDays(14))->with('responses.donor.profile.batch')->latest('id')->get()
                ->map(fn (BloodRequest $item) => [
                    ...$this->facts($item),
                    'state' => $item->state(),
                    'told' => $item->responses->count(),
                    'donors' => $item->responses->whereIn('status', ['accepted', 'donated'])->filter(fn (BloodResponse $response) => $response->donor !== null)
                        ->map(fn (BloodResponse $response) => [
                            'id' => $response->id,
                            'name' => $response->donor->profile->displayName(),
                            'year' => $response->donor->profile->batch->year,
                            'phone' => $response->donor->phone,
                            'gave' => $response->status === 'donated',
                        ])->values(),
                ]),
        ]);
    }

    public function donor(Request $request): Response
    {
        $donor = DonorProfile::find($request->user()->id);

        return Inertia::render('blood/donor', [
            'districts' => config('community.districts'),
            'groups' => config('community.blood.groups'),
            'donor' => $donor ? [...$donor->only(['blood_group', 'district', 'area', 'is_available']), 'last_donated_on' => $donor->last_donated_on?->format('Y-m-d')] : null,
        ]);
    }

    public function saveDonor(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'blood_group' => ['required', Rule::in(config('community.blood.groups'))],
            'district' => ['required', Rule::in(array_keys(config('community.districts')))],
            'area' => 'nullable|string|max:100',
            'last_donated_on' => 'nullable|date_format:Y-m-d|before_or_equal:'.now('Asia/Dhaka')->format('Y-m-d'),
            'is_available' => 'required|boolean',
        ]);
        DonorProfile::updateOrCreate(['user_id' => $request->user()->id], $data);

        return redirect('/blood')->with('notice', __('Saved.'));
    }

    public function stopDonor(Request $request): RedirectResponse
    {
        DonorProfile::where('user_id', $request->user()->id)->delete();
        BloodResponse::where('donor_id', $request->user()->id)->where('status', 'alerted')->delete();

        return redirect('/blood')->with('notice', __('Saved.'));
    }

    public function create(Request $request): Response
    {
        return Inertia::render('blood/request', [
            'districts' => config('community.districts'),
            'groups' => config('community.blood.groups'),
            'phone' => $request->user()->phone,
        ]);
    }

    public function store(Request $request, BloodAlerts $alerts): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'blood_group' => ['required', Rule::in(config('community.blood.groups'))],
            'bags' => 'required|integer|between:1,10',
            'hospital' => 'required|string|max:200',
            'district' => ['required', Rule::in(array_keys(config('community.districts')))],
            'area' => 'nullable|string|max:100',
            'contact_phone' => 'required|string|max:30',
            'needed_by' => 'required|date_format:Y-m-d\TH:i',
            'note' => 'nullable|string|max:500',
        ]);
        $data['contact_phone'] = Phone::normalize($data['contact_phone']) ?? throw ValidationException::withMessages(['contact_phone' => __('Enter a correct mobile number.')]);
        $data['needed_by'] = Carbon::createFromFormat('Y-m-d\TH:i', $data['needed_by'], 'Asia/Dhaka')->utc();

        if ($data['needed_by']->isPast() || $data['needed_by']->isAfter(now()->addDays(30))) {
            throw ValidationException::withMessages(['needed_by' => __('Choose a time within the next 30 days.')]);
        }

        if (BloodRequest::open()->where('user_id', $user->id)->count() >= config('community.blood.open_limit')) {
            throw ValidationException::withMessages(['blood_group' => __('Close an earlier request first.')]);
        }

        $blood = DB::transaction(function () use ($user, $data, $alerts) {
            $blood = BloodRequest::create([...$data, 'user_id' => $user->id]);
            $alerts->choose($blood);

            return $blood;
        });
        // The person who asked does not wait while the messages go out.
        dispatch(fn () => app(BloodAlerts::class)->send($blood))->afterResponse();

        return redirect('/blood')->with('notice', __('Donors are being told now.'));
    }

    public function answer(Request $request, int $id, MemberSms $sms): RedirectResponse
    {
        $user = $request->user();
        $answer = $request->validate(['answer' => ['required', Rule::in(['accepted', 'declined', 'donated'])]])['answer'];

        $agreed = DB::transaction(function () use ($user, $id, $answer) {
            $blood = BloodRequest::with('responses', 'user.profile')->where('user_id', '!=', $user->id)->lockForUpdate()->findOrFail($id);
            $mine = $blood->responses->firstWhere('donor_id', $user->id);

            if ($answer === 'donated') {
                abort_unless($mine?->status === 'accepted', 422);
                $mine->update(['status' => 'donated']);
                DonorProfile::where('user_id', $user->id)->update(['last_donated_on' => now('Asia/Dhaka')->format('Y-m-d')]);

                return null;
            }

            $blood->isOpen() || throw ValidationException::withMessages(['answer' => __('This request is closed.')]);
            abort_if($mine?->status === 'donated', 422);

            if ($mine?->status === $answer) {
                return null;
            }

            if ($answer === 'accepted' && $blood->agreed() >= $blood->bags) {
                throw ValidationException::withMessages(['answer' => __('Enough donors have already agreed. Thank you.')]);
            }

            BloodResponse::updateOrCreate(['blood_request_id' => $blood->id, 'donor_id' => $user->id], ['status' => $answer]);

            return $answer === 'accepted' ? $blood : null;
        });

        if ($agreed) {
            $sms->send($agreed->user, 'donor', ['donor' => $user->profile->displayName(), 'phone' => $user->phone]);
        }

        return back()->with('notice', $agreed ? __('Thank you. Please call the number shown.') : __('Saved.'));
    }

    public function close(Request $request, int $id): RedirectResponse
    {
        $status = $request->validate(['status' => ['required', Rule::in(['fulfilled', 'cancelled'])]])['status'];
        BloodRequest::where('user_id', $request->user()->id)->where('status', 'open')->findOrFail($id)->update(['status' => $status]);

        return back()->with('notice', __('Saved.'));
    }

    /** @return array<string, mixed> what every approved member may see */
    private function facts(BloodRequest $item): array
    {
        return [
            ...$item->only(['id', 'blood_group', 'bags', 'hospital', 'district', 'area', 'note']),
            'by' => $item->needed_by->toIso8601String(),
            'agreed' => $item->agreed(),
        ];
    }
}
