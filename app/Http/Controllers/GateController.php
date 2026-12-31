<?php

namespace App\Http\Controllers;

use App\Models\Attendee;
use App\Models\CheckIn;
use App\Models\Event;
use App\Services\GateService;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GateController extends Controller
{
    public function show(): Response
    {
        return Inertia::render('gate');
    }

    public function scan(Request $request, GateService $gate): JsonResponse
    {
        $data = $request->validate([
            'code' => 'required|string|max:100',
            'gate' => 'required|string|max:50',
            'scan_key' => 'required|uuid',
        ]);

        return response()->json($gate->scan(Event::reunion(), $data['code'], $data['gate'], $request->user(), $data['scan_key']));
    }

    public function handout(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['tshirt_given' => 'required|boolean', 'coupons_given' => 'required|boolean']);
        CheckIn::findOrFail($id)->update($data);

        return response()->json(['ok' => true]);
    }

    /** The name list, for a guest whose phone is dead or lost. */
    public function search(Request $request): JsonResponse
    {
        $term = trim($request->validate(['q' => 'required|string|min:3|max:100'])['q']);
        $like = '%'.addcslashes($term, '%_\\').'%';
        $phone = Phone::normalize($term);

        $people = Attendee::with('registration.user.profile.batch', 'validTicket', 'checkIn')
            ->whereHas('registration', fn ($query) => $query->where('event_id', Event::reunion()->id)->where('status', 'confirmed'))
            ->where(fn ($query) => $query
                ->where('name', 'like', $like)
                ->orWhereHas('registration', fn ($inner) => $inner
                    ->where('reference', $term)
                    ->when($phone, fn ($match) => $match->orWhereHas('user', fn ($user) => $user->where('phone', $phone)))))
            ->limit(20)
            ->get();

        return response()->json($people->map(fn (Attendee $attendee) => [
            ...GateService::describe($attendee),
            'code' => $attendee->checkIn ? null : $attendee->validTicket?->code,
            'entered' => $attendee->checkIn !== null,
        ]));
    }
}
