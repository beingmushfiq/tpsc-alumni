<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\AidApplication;
use App\Models\Donation;
use App\Models\Expense;
use App\Models\Fund;
use App\Models\Membership;
use App\Models\Payment;
use App\Models\Setting;
use App\Services\Collect;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Funds, gifts and help. What came in and what was spent is shown to everyone who can open the page. */
class GivingController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('giving/index', [
            'funds' => Fund::orderByRaw("status = 'open' DESC")->orderBy('id')->get()->map($this->line(...)),
            'mayApply' => $request->user()?->isApproved() ?? false,
        ]);
    }

    public function show(Request $request, int $id): Response
    {
        $fund = Fund::findOrFail($id);
        $gifts = Donation::where('fund_id', $id)->whereHas('payments', fn ($query) => $query->where('status', 'confirmed'))->with('user.profile.batch')->latest('id')->limit(100)->get();

        return Inertia::render('giving/show', [
            'fund' => [...$this->line($fund), 'about' => $fund->about],
            'gifts' => $gifts->map(fn (Donation $gift) => [
                'id' => $gift->id,
                // Who asked to stay unnamed is not sent to the browser at all.
                'name' => $gift->is_anonymous ? null : ($gift->donor_name ?? $gift->user?->profile->displayName()),
                'year' => $gift->is_anonymous ? null : $gift->user?->profile->batch->year,
                'amount' => $gift->amount,
                'at' => $gift->created_at->toIso8601String(),
            ]),
            'expenses' => $fund->expenses()->latest('spent_on')->latest('id')->limit(200)->get()->map(fn (Expense $item) => [...$item->only(['id', 'title', 'amount']), 'on' => $item->spent_on->format('Y-m-d')]),
            'numbers' => (object) Collect::numbers(),
            'name' => $request->user()?->profile?->displayName(),
        ]);
    }

    /** Visitors can give too. The treasurer matches the transaction before it counts. */
    public function give(Request $request, int $id): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'amount' => 'required|integer|min:10|max:10000000',
            'donor_name' => [Rule::requiredIf(! $user?->profile), 'nullable', 'string', 'max:150'],
            'is_anonymous' => 'required|boolean',
        ]);

        Collect::take($request, function () use ($user, $id, $data) {
            $fund = Fund::where('status', 'open')->findOrFail($id);
            $gift = Donation::create([
                'fund_id' => $fund->id,
                'user_id' => $user?->id,
                'donor_name' => $user?->profile ? null : $data['donor_name'],
                'amount' => $data['amount'],
                'is_anonymous' => $data['is_anonymous'],
            ]);

            return ['donation_id' => $gift->id, 'amount' => $gift->amount];
        });

        return back()->with('notice', __('Thank you. Your gift shows here once the treasurer has matched it.'));
    }

    public function help(Request $request): Response
    {
        return Inertia::render('giving/help', [
            'funds' => Fund::where('status', 'open')->where('type', '!=', 'general')->get()->map(fn (Fund $fund) => [...$fund->only(['id', 'type']), 'name' => $fund->name()]),
            'own' => AidApplication::where('submitted_by', $request->user()->id)->with('fund')->latest('id')->get()->map($this->application(...)),
        ]);
    }

    public function askHelp(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'fund_id' => ['required', Rule::exists('funds', 'id')->where('status', 'open')->whereNot('type', 'general')],
            'applicant_name' => 'required|string|max:150',
            'details' => 'required|string|max:5000',
            'amount_requested' => 'nullable|integer|min:1|max:10000000',
        ]);

        if (AidApplication::where('submitted_by', $request->user()->id)->whereIn('status', ['submitted', 'reviewing'])->count() >= 3) {
            throw ValidationException::withMessages(['details' => __('Wait for an answer to your earlier requests first.')]);
        }

        AidApplication::create([...$data, 'submitted_by' => $request->user()->id]);

        return back()->with('notice', __('Your request has been sent. Only the super admins and the treasurer can read it.'));
    }

    /** The desk of the treasurer and the super admins. */
    public function desk(Request $request): Response
    {
        return Inertia::render('giving/desk', [
            'admin' => $request->user()->hasRole('super_admin'),
            'treasurer' => $request->user()->hasRole('treasurer'),
            'funds' => Fund::orderBy('id')->get()->map(fn (Fund $fund) => [...$this->line($fund), ...$fund->only(['name_bn', 'name_en', 'about'])]),
            'applications' => AidApplication::with('fund', 'sender.profile.batch')->orderByRaw("FIELD(status, 'submitted', 'reviewing', 'approved', 'paid', 'declined')")->latest('id')->limit(100)->get()
                ->map(fn (AidApplication $item) => [
                    ...$this->application($item),
                    'sender' => $item->sender->profile->displayName(),
                    'year' => $item->sender->profile->batch->year,
                    'phone' => $item->sender->phone,
                ]),
            'fees' => ['annual' => Setting::read('membership_annual'), 'lifetime' => Setting::read('membership_lifetime')],
            'members' => Membership::where('status', 'active')->where(fn ($query) => $query->whereNull('ends_on')->orWhere('ends_on', '>=', now('Asia/Dhaka')->format('Y-m-d')))->distinct()->count('user_id'),
        ]);
    }

    public function saveFund(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'id' => 'nullable|integer',
            'name_bn' => 'required|string|max:150',
            'name_en' => 'nullable|string|max:150',
            'type' => ['required', Rule::in(Fund::TYPES)],
            'about' => 'nullable|string|max:5000',
            'target_amount' => 'nullable|integer|min:1|max:1000000000',
            'status' => ['required', Rule::in(['open', 'closed'])],
        ]);
        $fund = isset($data['id']) ? Fund::findOrFail($data['id']) : new Fund;
        $fund->fill([...$data, 'name_en' => $data['name_en'] ?? $data['name_bn']])->save();
        ActivityLog::record('fund.saved', $fund, $data);

        return back()->with('notice', __('Saved.'));
    }

    public function spend(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'fund_id' => 'required|exists:funds,id',
            'title' => 'required|string|max:200',
            'amount' => 'required|integer|min:1|max:10000000',
            'spent_on' => 'required|date_format:Y-m-d|before_or_equal:'.now('Asia/Dhaka')->format('Y-m-d'),
        ]);
        DB::transaction(fn () => $this->record($request, $data));

        return back()->with('notice', __('Saved.'));
    }

    /** A super admin decides. The treasurer then pays, and the report shows the amount without a name. */
    public function decide(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(['approved', 'declined', 'paid'])],
            'amount_approved' => 'required_if:status,approved|nullable|integer|min:1|max:10000000',
        ]);
        abort_unless($request->user()->hasRole($data['status'] === 'paid' ? 'treasurer' : 'super_admin'), 403);

        DB::transaction(function () use ($request, $id, $data) {
            $item = AidApplication::with('fund')->whereIn('status', $data['status'] === 'paid' ? ['approved'] : ['submitted', 'reviewing'])->lockForUpdate()->findOrFail($id);

            if ($data['status'] === 'paid') {
                $this->record($request, [
                    'fund_id' => $item->fund_id,
                    'title' => $item->fund->type === 'scholarship' ? __('A scholarship') : __('Emergency help for one person'),
                    'amount' => $item->amount_approved,
                    'spent_on' => now('Asia/Dhaka')->format('Y-m-d'),
                ]);
            }

            $item->update([
                'status' => $data['status'],
                ...($data['status'] === 'approved' ? ['amount_approved' => $data['amount_approved']] : []),
                ...($data['status'] === 'paid' ? [] : ['reviewed_by' => $request->user()->id]),
            ]);
            // The reasons are private, so the log keeps only the decision.
            ActivityLog::record("aid.{$data['status']}", $item, $item->only(['fund_id', 'amount_approved']));
        });

        return back()->with('notice', __('Saved.'));
    }

    /** @param array<string, mixed> $data */
    private function record(Request $request, array $data): void
    {
        // The fund is locked, so two payments at once cannot spend the same money.
        $fund = Fund::lockForUpdate()->findOrFail($data['fund_id']);

        if ($fund->raised() - $fund->spent() < $data['amount']) {
            throw ValidationException::withMessages(['amount' => __('This fund does not hold that much money.')]);
        }

        ActivityLog::record('fund.spent', $fund->expenses()->create([...$data, 'recorded_by' => $request->user()->id]), $data);
    }

    /** @return array<string, mixed> */
    private function line(Fund $fund): array
    {
        return [
            ...$fund->only(['id', 'type', 'status']),
            'name' => $fund->name(),
            'target' => $fund->target_amount,
            'raised' => $fund->raised(),
            'spent' => $fund->spent(),
            'givers' => Payment::where('status', 'confirmed')->whereHas('donation', fn ($query) => $query->where('fund_id', $fund->id))->count(),
        ];
    }

    /** @return array<string, mixed> */
    private function application(AidApplication $item): array
    {
        return [
            ...$item->only(['id', 'applicant_name', 'details', 'amount_requested', 'amount_approved', 'status']),
            'fund' => $item->fund->name(),
            'at' => $item->created_at->toIso8601String(),
        ];
    }
}
