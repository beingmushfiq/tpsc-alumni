<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Attendee;
use App\Models\Batch;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Payment;
use App\Models\Profile;
use App\Models\Registration;
use App\Models\RepresentativeOffer;
use App\Models\RoleAssignment;
use App\Models\Setting;
use App\Models\User;
use App\Site\Answers;
use App\Support\Csv;
use App\Support\Phone;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminController extends Controller
{
    private const ROLES = ['super_admin', 'treasurer', 'event_manager', 'batch_representative', 'gate_volunteer'];

    public function show(Request $request): Response
    {
        $event = Event::reunion()->load('prices');
        $counted = fn () => Attendee::whereHas('registration', fn ($query) => $query->where('event_id', $event->id)->whereIn('status', Registration::HOLDING));
        $recentFrom = $event->prices->where('attendee_type', 'alumnus')->max('batch_year_from');
        $price = fn (string $type, ?int $from = null) => $event->prices
            ->where('attendee_type', $type)
            ->when($from !== null, fn ($prices) => $prices->where('batch_year_from', $from))
            ->sortBy('batch_year_from')
            ->first()?->amount;

        return Inertia::render('admin', [
            'stats' => [
                'members' => Profile::where('approval', 'approved')->count(),
                'pending' => Profile::where('approval', 'pending')->count(),
                'people' => $counted()->count(),
                'confirmedMoney' => (int) Payment::where('status', 'confirmed')->sum('amount'),
                'entered' => CheckIn::whereHas('attendee.registration', fn ($query) => $query->where('event_id', $event->id))->count(),
                'tshirts' => $counted()->selectRaw('tshirt_size as label, count(*) as total')->groupBy('tshirt_size')->pluck('total', 'label'),
                'foods' => $counted()->selectRaw('food_choice as label, count(*) as total')->groupBy('food_choice')->pluck('total', 'label'),
            ],
            'reunion' => [
                'status' => $event->status,
                'date' => $event->starts_at?->timezone('Asia/Dhaka')->format('Y-m-d'),
                'closes' => $event->registration_closes_at?->timezone('Asia/Dhaka')->format('Y-m-d'),
                'refund_until' => $event->refund_until?->format('Y-m-d'),
                'seat_limit' => $event->seat_limit,
                'recent_from' => $recentFrom && $recentFrom > 1947 ? $recentFrom : 2020,
                'alumnus' => $price('alumnus', 1947),
                'alumnus_recent' => $recentFrom > 1947 ? $price('alumnus', $recentFrom) : null,
                'spouse' => $price('spouse'),
                'child' => $price('child'),
                'guest' => $price('guest'),
                'bkash_number' => Setting::read('bkash_number'),
                'nagad_number' => Setting::read('nagad_number'),
            ],
            'roles' => $request->user()->hasRole('super_admin')
                ? RoleAssignment::with('user.profile', 'batch')->get()->filter(fn (RoleAssignment $item) => $item->user !== null)->map(fn (RoleAssignment $item) => [
                    'id' => $item->id,
                    'role' => $item->role,
                    'year' => $item->batch?->year,
                    'name' => $item->user->profile?->displayName(),
                    'phone' => $item->user->phone,
                ])->values()
                : null,
            'offers' => $request->user()->hasRole('super_admin')
                ? RepresentativeOffer::with('user.profile', 'batch')->where('status', 'pending')->oldest()->get()->filter(fn (RepresentativeOffer $offer) => $offer->user !== null)->map(fn (RepresentativeOffer $offer) => [
                    'id' => $offer->id,
                    'name' => $offer->user->profile?->displayName(),
                    'phone' => $offer->user->phone,
                    'year' => $offer->batch->year,
                ])->values()
                : null,
        ]);
    }

    public function saveReunion(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(['draft', 'published', 'finished', 'cancelled'])],
            'date' => 'nullable|date',
            'closes' => 'nullable|date',
            'refund_until' => 'nullable|date',
            'seat_limit' => 'nullable|integer|min:1|max:100000',
            'recent_from' => 'required|integer|between:1948,'.Batch::lastYear(),
            'alumnus' => 'nullable|integer|min:0|max:1000000',
            'alumnus_recent' => 'nullable|integer|min:0|max:1000000',
            'spouse' => 'nullable|integer|min:0|max:1000000',
            'child' => 'nullable|integer|min:0|max:1000000',
            'guest' => 'nullable|integer|min:0|max:1000000',
        ]);

        DB::transaction(function () use ($data) {
            $event = Event::where('slug', 'reunion-2027')->lockForUpdate()->firstOrFail();
            $event->update([
                'status' => $data['status'],
                'starts_at' => isset($data['date']) ? Carbon::parse($data['date'], 'Asia/Dhaka')->utc() : null,
                // Registration stays open until the end of the chosen day in Bangladesh.
                'registration_closes_at' => isset($data['closes']) ? Carbon::parse($data['closes'], 'Asia/Dhaka')->endOfDay()->utc() : null,
                'refund_until' => $data['refund_until'] ?? null,
                'seat_limit' => $data['seat_limit'] ?? null,
            ]);
            $event->prices()->delete();

            foreach ($this->priceRows($data) as $row) {
                $event->prices()->create($row);
            }

            ActivityLog::record('reunion.updated', $event, $data);
        });

        return back()->with('notice', __('Saved.'));
    }

    /** Where members send money, so only a super admin may change it. */
    public function saveNumbers(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'bkash_number' => 'nullable|string|max:30',
            'nagad_number' => 'nullable|string|max:30',
        ]);

        foreach (['bkash_number', 'nagad_number'] as $key) {
            $typed = $data[$key] ?? null;

            if ($typed && ! Phone::normalize($typed)) {
                throw ValidationException::withMessages([$key => __('Enter a correct mobile number.')]);
            }
        }

        foreach ($data as $key => $typed) {
            Setting::put($key, $typed ? Phone::normalize($typed) : null);
        }

        ActivityLog::record('numbers.updated', null, $data);

        return back()->with('notice', __('Saved.'));
    }

    public function addRole(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'phone' => 'required|string',
            'role' => ['required', Rule::in(self::ROLES)],
            'year' => 'required_if:role,batch_representative|nullable|integer|between:'.Batch::FIRST_YEAR.','.Batch::lastYear(),
        ]);
        $user = User::where('phone', Phone::normalize($data['phone']))->first()
            ?? throw ValidationException::withMessages(['phone' => __('Nobody has joined with this number yet.')]);

        $batchId = $data['role'] === 'batch_representative' ? Batch::firstOrCreate(['exam' => 'SSC', 'year' => $data['year']])->id : null;

        if ($batchId && RepresentativeController::isFull($batchId)) {
            throw ValidationException::withMessages(['year' => __('This batch already has two representatives.')]);
        }

        $role = RoleAssignment::firstOrCreate([
            'user_id' => $user->id,
            'role' => $data['role'],
            'batch_id' => $batchId,
        ], ['granted_by' => $request->user()->id]);
        ActivityLog::record('role.added', $role, $role->only(['user_id', 'role', 'batch_id']));

        return back()->with('notice', __('Saved.'));
    }

    public function removeRole(int $id): RedirectResponse
    {
        DB::transaction(function () use ($id) {
            $admins = RoleAssignment::where('role', 'super_admin')->lockForUpdate()->count();
            $role = RoleAssignment::findOrFail($id);

            if ($role->role === 'super_admin' && $admins === 1) {
                throw ValidationException::withMessages(['role' => __('The last full admin cannot be removed.')]);
            }

            $role->delete();
            ActivityLog::record('role.removed', $role, $role->only(['user_id', 'role', 'batch_id']));
        });

        return back()->with('notice', __('Saved.'));
    }

    public function exportPeople(Answers $answers): StreamedResponse
    {
        $extra = $answers->extra();

        return Csv::download(
            'reunion-people.csv',
            ['Reference', 'Status', 'Batch', 'Member', 'Phone', 'Person', 'Type', 'T-shirt', 'Food', 'Price', 'Entered', ...array_map(fn (array $question) => $question['name']['bn'], $extra)],
            Attendee::with('registration.user.profile.batch', 'checkIn')->whereHas('registration', fn ($query) => $query->where('event_id', Event::reunion()->id)),
            fn (Attendee $attendee) => [
                $attendee->registration->reference,
                $attendee->registration->status,
                $attendee->registration->user->profile->batch->year,
                $attendee->registration->user->profile->displayName(),
                $attendee->registration->user->phone,
                $attendee->name,
                $attendee->type,
                $attendee->tshirt_size,
                $attendee->food_choice,
                $attendee->price,
                $attendee->checkIn?->scanned_at->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
                ...array_map(fn (array $question) => $answers->readable($question, $attendee->registration->user->profile), $extra),
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $data
     * @return list<array<string, mixed>>
     */
    private function priceRows(array $data): array
    {
        $rows = [];
        $add = function (string $type, ?int $amount, int $from = 1947, int $to = 9999) use (&$rows) {
            if ($amount !== null) {
                $rows[] = ['attendee_type' => $type, 'amount' => $amount, 'batch_year_from' => $from, 'batch_year_to' => $to];
            }
        };

        $add('alumnus', $data['alumnus'] ?? null, 1947, $data['recent_from'] - 1);
        $add('alumnus', $data['alumnus_recent'] ?? null, $data['recent_from']);

        foreach (['spouse', 'child', 'guest'] as $type) {
            $add($type, $data[$type] ?? null);
        }

        return $rows;
    }
}
