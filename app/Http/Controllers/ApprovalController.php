<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Batch;
use App\Models\Profile;
use App\Models\Registration;
use App\Models\RoleAssignment;
use App\Models\User;
use App\Notifications\ApprovalQuestion;
use App\Services\Sms\MemberSms;
use App\Services\TicketService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ApprovalController extends Controller
{
    public function index(Request $request): Response
    {
        $pending = $this->reviewable($request->user())
            ->with(['batch', 'user.registrations', 'user.notifications'])
            ->oldest()
            ->paginate(30);
        $batchIds = $request->user()->approvableBatchIds();

        return Inertia::render('approvals', [
            'years' => $batchIds === null ? [] : Batch::whereIn('id', $batchIds)->orderBy('year')->pluck('year'),
            'total' => $pending->total(),
            'prevPage' => $pending->previousPageUrl(),
            'nextPage' => $pending->nextPageUrl(),
            'people' => collect($pending->items())->map(fn (Profile $profile) => [
                'id' => $profile->user_id,
                'name' => $profile->displayName(),
                'year' => $profile->batch->year,
                'photo' => $profile->photoUrl(),
                'refused' => $profile->approval === 'rejected',
                'group' => $profile->study_group,
                'city' => $profile->city,
                'profession' => $profile->profession,
                'paid' => $profile->user->registrations->whereIn('status', Registration::HOLDING)->isNotEmpty(),
                'questions' => $profile->user->notifications->map(fn ($item) => ['text' => $item->data['text'], 'answer' => $item->data['answer'] ?? null])->values(),
            ]),
        ]);
    }

    public function decide(Request $request, int $userId, TicketService $tickets, MemberSms $sms): RedirectResponse
    {
        $decision = $request->validate(['decision' => ['required', Rule::in(['approved', 'rejected'])]])['decision'];
        $profile = $this->reviewable($request->user())->findOrFail($userId);

        $profile->forceFill([
            'approval' => $decision,
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
        ])->save();
        ActivityLog::record("member.{$decision}", $profile);

        if ($decision === 'approved') {
            // One SMS is enough: with a confirmed payment, the tickets message says it all.
            $issued = $profile->user->registrations()->where('status', 'confirmed')->get()->filter($tickets->issueIfReady(...))->isNotEmpty();
            $issued || $sms->send($profile->user, 'approved', ['url' => url('/me')]);
        }

        return back();
    }

    public function ask(Request $request, int $userId): RedirectResponse
    {
        $data = $request->validate(['question' => 'required|string|max:500']);
        $profile = $this->reviewable($request->user())->with('user')->findOrFail($userId);
        $profile->user->notify(new ApprovalQuestion($data['question'], $request->user()->profile?->displayName() ?? __('Admin')));

        return back()->with('notice', __('Your question has been sent.'));
    }

    /**
     * Nobody can review their own account. Admins also see people a batch representative did not
     * recognise, so one person's "no" is never final.
     */
    private function reviewable(User $reviewer): Builder
    {
        $batchIds = $reviewer->approvableBatchIds();
        $query = Profile::query()->whereHas('user')->where('user_id', '!=', $reviewer->id);

        if ($batchIds !== null) {
            return $query->where('approval', 'pending')->whereIn('batch_id', $batchIds);
        }

        $admins = RoleAssignment::where('role', 'super_admin')->pluck('user_id');

        return $query->where(fn (Builder $inner) => $inner
            ->where('approval', 'pending')
            ->orWhere(fn (Builder $refused) => $refused->where('approval', 'rejected')->whereNotIn('approved_by', $admins)));
    }
}
