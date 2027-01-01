<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Club;
use App\Models\ClubCourse;
use App\Models\ClubEnrolment;
use App\Models\ClubMaterial;
use App\Models\ClubMember;
use App\Models\ClubSession;
use App\Services\Collect;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** What members see and do in the clubs. Running a club is in ClubDeskController. */
class ClubController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $mine = ClubMember::where('user_id', $user->id)->whereIn('status', ['active', 'pending'])->pluck('status', 'club_id');
        $admin = $user->hasRole('super_admin');

        return Inertia::render('clubs/index', [
            'clubs' => ($admin ? Club::query() : Club::active())
                ->withCount(['members' => fn ($query) => $query->where('status', 'active')])
                ->with(['sessions' => fn ($query) => $query->where('status', 'planned')->where('ends_at', '>', now())->orderBy('starts_at')])
                ->orderBy('id')->get()->map(fn (Club $club) => [
                    ...$club->only(['id', 'slug', 'category', 'status']),
                    'name' => $club->name(),
                    'members' => $club->members_count,
                    'next' => $club->sessions->first()?->starts_at->toIso8601String(),
                    'mine' => $mine[$club->id] ?? null,
                ]),
            'admin' => $admin,
        ]);
    }

    public function show(Request $request, string $slug): Response
    {
        $user = $request->user();
        $club = Club::where('slug', $slug)->firstOrFail();
        $runs = $club->isRunBy($user);
        abort_if($club->status === 'closed' && ! $runs, 404);
        $member = $club->membershipOf($user);
        $inside = $runs || $member?->status === 'active';
        $enrolments = ClubEnrolment::where('user_id', $user->id)->whereIn('course_id', $club->courses()->select('id'))->with('payments')->get()->keyBy('course_id');

        return Inertia::render('clubs/show', [
            'club' => [...$club->only(['id', 'slug', 'category', 'about', 'join_rule', 'status']), 'name' => $club->name()],
            'mine' => $member?->status,
            'runs' => $runs,
            'waiting' => $runs ? $club->members()->where('status', 'pending')->count() : 0,
            'count' => $club->members()->where('status', 'active')->count(),
            'officers' => $club->members()->with('user.profile.batch')->where('status', 'active')->whereIn('role', ClubMember::OFFICERS)->orderByDesc('role')->get()
                ->filter(fn (ClubMember $item) => $item->user !== null)
                ->map(fn (ClubMember $item) => ['id' => $item->id, 'role' => $item->role, 'name' => $item->user->profile->displayName(), 'year' => $item->user->profile->batch->year])->values(),
            'sessions' => $club->sessions()->with('course')->where('status', 'planned')->where('ends_at', '>', now())->orderBy('starts_at')->limit(20)->get()
                ->map(fn (ClubSession $session) => [
                    ...$session->only(['id', 'title', 'place']),
                    'course' => $session->course?->title,
                    'starts' => $session->starts_at->toIso8601String(),
                    // The meeting's address is for people who belong to it.
                    'url' => $inside && ($session->course_id === null || $runs || in_array($enrolments->get($session->course_id)?->status, ['enrolled', 'completed'], true)) ? $session->online_url : null,
                ]),
            'courses' => $club->courses()->where('status', '!=', 'draft')->latest('id')->get()->map(fn (ClubCourse $course) => [
                ...$course->only(['id', 'title', 'about', 'trainer_name', 'fee', 'min_attendance_percent', 'status']),
                'seats' => $course->seatsLeft(),
                'mine' => $this->enrolment($course, $enrolments->get($course->id)),
            ]),
            'materials' => $inside ? $club->materials()->latest('id')->limit(100)->get()->map(fn (ClubMaterial $item) => $item->only(['id', 'title', 'url'])) : null,
            'numbers' => (object) Collect::numbers(),
        ]);
    }

    public function join(Request $request, int $id): RedirectResponse
    {
        $club = Club::active()->findOrFail($id);
        $member = ClubMember::firstOrNew(['club_id' => $club->id, 'user_id' => $request->user()->id]);

        if (! $member->exists || $member->status === 'left') {
            $member->fill(['role' => 'member', 'status' => $club->join_rule === 'open' ? 'active' : 'pending'])->save();
        } elseif ($member->status === 'removed') {
            throw ValidationException::withMessages(['join' => __('Please talk to the people who run this club first.')]);
        }

        return back()->with('notice', $member->status === 'active' ? __('Welcome to the club.') : __('The club will answer your request.'));
    }

    public function leave(Request $request, int $id): RedirectResponse
    {
        ClubMember::where('club_id', $id)->where('user_id', $request->user()->id)->whereIn('status', ['active', 'pending'])->firstOrFail()
            ->update(['status' => 'left', 'role' => 'member']);

        return back()->with('notice', __('Saved.'));
    }

    public function enrol(Request $request, int $id): RedirectResponse
    {
        $user = $request->user();
        $fee = (int) $request->validate(['fee' => 'required|integer'])['fee'];

        $save = function (string $status) use ($user, $id, $fee) {
            $course = ClubCourse::whereHas('club', fn ($query) => $query->where('status', 'active'))->lockForUpdate()->findOrFail($id);
            $mine = ClubEnrolment::with('payments')->where('course_id', $id)->where('user_id', $user->id)->first();

            if ($course->status !== 'open') {
                throw ValidationException::withMessages(['enrol' => __('Enrolment is closed for this course.')]);
            }

            if ($course->fee !== $fee) {
                throw ValidationException::withMessages(['enrol' => __('The price has changed. Please check the new total.')]);
            }

            if (in_array($mine?->status, ['enrolled', 'completed'], true) || $mine?->payments->contains('status', 'submitted')) {
                throw ValidationException::withMessages(['enrol' => __('You are already in this course.')]);
            }

            if ($mine?->status !== 'awaiting_payment' && $course->seatsLeft() === 0) {
                throw ValidationException::withMessages(['enrol' => __('There are not enough seats left.')]);
            }

            // Taking a course makes one a member of the club too, unless the club has sent the person away.
            $member = ClubMember::firstOrNew(['club_id' => $course->club_id, 'user_id' => $user->id]);
            $member->status === 'removed' && throw ValidationException::withMessages(['enrol' => __('Please talk to the people who run this club first.')]);
            $member->fill(['status' => 'active'])->save();

            return ClubEnrolment::updateOrCreate(['course_id' => $id, 'user_id' => $user->id], ['status' => $status]);
        };

        if ($fee === 0) {
            DB::transaction(fn () => $save('enrolled'), attempts: 3);

            return back()->with('notice', __('You are in the course.'));
        }

        Collect::take($request, fn () => ['enrolment_id' => $save('awaiting_payment')->id, 'amount' => $fee]);

        return back()->with('notice', __('The treasurer will check your payment.'));
    }

    /** Anyone with the code can see that a certificate is real, so an employer can check it. */
    public function certificate(string $code): Response
    {
        $enrolment = ClubEnrolment::with('course.club', 'user.profile.batch')->whereRaw('certificate_code = BINARY ?', [$code])->firstOrFail();

        return Inertia::render('clubs/certificate', [
            'name' => $enrolment->user->profile->displayName(),
            'year' => $enrolment->user->profile->batch->year,
            'course' => $enrolment->course->title,
            'club' => $enrolment->course->club->name(),
            'trainer' => $enrolment->course->trainer_name,
            'on' => $enrolment->certificate_issued_at->toIso8601String(),
            'url' => url("/certificates/{$code}"),
            'code' => $code,
        ]);
    }

    public function form(?int $id = null): Response
    {
        $club = $id ? Club::findOrFail($id) : null;

        return Inertia::render('clubs/form', [
            'categories' => Club::CATEGORIES,
            'club' => $club?->only(['id', 'name_bn', 'name_en', 'slug', 'category', 'about', 'join_rule', 'status']),
        ]);
    }

    public function save(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'id' => 'nullable|integer',
            'name_bn' => 'required|string|max:150',
            'name_en' => 'required|string|max:150',
            'slug' => ['required', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', 'max:120', Rule::notIn(['new']), Rule::unique('clubs')->ignore($request->integer('id') ?: null)],
            'category' => ['required', Rule::in(Club::CATEGORIES)],
            'about' => 'nullable|string|max:5000',
            'join_rule' => ['required', Rule::in(['open', 'request'])],
            'status' => ['required', Rule::in(['active', 'closed'])],
        ]);
        $club = isset($data['id']) ? Club::findOrFail($data['id']) : new Club;
        $club->fill($data)->save();
        ActivityLog::record('club.saved', $club, $data);

        return redirect("/clubs/{$club->slug}")->with('notice', __('Saved.'));
    }

    /** @return array<string, mixed>|null */
    private function enrolment(ClubCourse $course, ?ClubEnrolment $mine): ?array
    {
        $last = $mine?->payments->sortByDesc('id')->first();

        return $mine && $mine->status !== 'dropped' ? [
            'status' => $mine->status,
            'checking' => $last?->status === 'submitted',
            'rejected' => $last?->status === 'rejected' ? $last->reason : null,
            'attendance' => $course->attendanceOf($mine->user_id),
            'certificate' => $mine->certificate_code,
        ] : null;
    }
}
