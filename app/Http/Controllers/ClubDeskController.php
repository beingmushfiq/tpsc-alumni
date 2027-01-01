<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Club;
use App\Models\ClubCourse;
use App\Models\ClubEnrolment;
use App\Models\ClubMember;
use App\Models\ClubSession;
use App\Services\Sms\MemberSms;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Running a club: its people, meetings, courses, attendance and certificates. For its officers and super admins. */
class ClubDeskController extends Controller
{
    public function show(Request $request, int $id): Response
    {
        $club = $this->club($request, $id);
        $courses = $club->courses()->with('enrolments.user.profile.batch')->latest('id')->get();
        $people = fn ($user) => ['user' => $user->id, 'name' => $user->profile->displayName(), 'year' => $user->profile->batch->year];

        return Inertia::render('clubs/desk', [
            'club' => [...$club->only(['id', 'slug']), 'name' => $club->name()],
            'mayChoose' => $this->mayChoose($request, $club),
            'members' => $club->members()->with('user.profile.batch')->whereIn('status', ['active', 'pending'])->orderByDesc('role')->orderBy('id')->get()
                ->filter(fn (ClubMember $item) => $item->user !== null)
                ->map(fn (ClubMember $item) => [...$item->only(['id', 'role', 'status']), ...$people($item->user)])->values(),
            'courses' => $courses->map(fn (ClubCourse $course) => [
                ...$course->only(['id', 'title', 'about', 'trainer_name', 'fee', 'seat_limit', 'min_attendance_percent', 'status']),
                'people' => $course->enrolments->whereIn('status', ['enrolled', 'completed', 'awaiting_payment'])->map(fn (ClubEnrolment $item) => [
                    ...$people($item->user),
                    'status' => $item->status,
                    'attendance' => $course->attendanceOf($item->user_id),
                    'certificate' => $item->certificate_code,
                ])->values(),
            ]),
            'sessions' => $club->sessions()->where('status', '!=', 'cancelled')->orderByDesc('starts_at')->limit(60)->get()->map(fn (ClubSession $session) => [
                ...$session->only(['id', 'title', 'place', 'online_url', 'status', 'course_id']),
                'starts' => $session->starts_at->toIso8601String(),
                'begun' => $session->starts_at->isPast(),
                'marks' => (object) DB::table('club_attendance')->where('session_id', $session->id)->pluck('status', 'user_id')->all(),
            ]),
            'materials' => $club->materials()->latest('id')->get(['id', 'title', 'url']),
        ]);
    }

    public function member(Request $request, int $id, int $memberId, MemberSms $sms): RedirectResponse
    {
        $club = $this->club($request, $id);
        $data = $request->validate([
            'status' => ['nullable', Rule::in(['active', 'removed'])],
            'role' => ['nullable', Rule::in(['member', ...ClubMember::OFFICERS])],
        ]);
        $member = $club->members()->with('user')->findOrFail($memberId);

        // Officers are chosen by the president or a super admin, and only they can send an officer away.
        if (isset($data['role']) || in_array($member->role, ClubMember::OFFICERS, true)) {
            abort_unless($this->mayChoose($request, $club), 403);
        }

        $welcome = $member->status === 'pending' && ($data['status'] ?? null) === 'active';
        $member->update([...array_filter($data), ...(($data['status'] ?? null) === 'removed' ? ['role' => 'member'] : [])]);
        ActivityLog::record('club.member', $member, $data);
        $welcome && $member->user && $sms->send($member->user, 'club', ['club' => $club->name()[$member->user->locale ?? 'bn'] ?? $club->name_bn, 'url' => url("/clubs/{$club->slug}")]);

        return back()->with('notice', __('Saved.'));
    }

    public function course(Request $request, int $id): RedirectResponse
    {
        $club = $this->club($request, $id);
        $data = $request->validate([
            'id' => 'nullable|integer',
            'title' => 'required|string|max:200',
            'about' => 'nullable|string|max:3000',
            'trainer_name' => 'nullable|string|max:150',
            'fee' => 'required|integer|min:0|max:100000',
            'seat_limit' => 'nullable|integer|min:1|max:10000',
            'min_attendance_percent' => 'required|integer|between:0,100',
            'status' => ['required', Rule::in(['draft', 'open', 'running', 'finished', 'cancelled'])],
        ]);
        $course = isset($data['id']) ? $club->courses()->findOrFail($data['id']) : new ClubCourse(['club_id' => $club->id]);

        // People have paid or joined at this price, so it stays as they saw it.
        if ($course->exists && $course->fee !== (int) $data['fee'] && $course->enrolments()->exists()) {
            throw ValidationException::withMessages(['fee' => __('The fee cannot change once someone has enrolled.')]);
        }

        unset($data['id']);
        $course->fill($data)->save();
        ActivityLog::record('club.course', $course, $data);

        return back()->with('notice', __('Saved.'));
    }

    public function session(Request $request, int $id): RedirectResponse
    {
        $club = $this->club($request, $id);
        $data = $request->validate([
            'title' => 'required|string|max:200',
            'course_id' => ['nullable', Rule::exists('club_courses', 'id')->where('club_id', $club->id)],
            'starts' => 'required|date_format:Y-m-d\TH:i',
            'minutes' => 'required|integer|between:15,720',
            'place' => 'nullable|required_without:online_url|string|max:200',
            'online_url' => 'nullable|url:https,http|max:500',
        ]);
        $starts = Carbon::createFromFormat('Y-m-d\TH:i', $data['starts'], 'Asia/Dhaka')->utc();
        $club->sessions()->create([
            'title' => $data['title'],
            'course_id' => $data['course_id'] ?? null,
            'place' => $data['place'] ?? null,
            'online_url' => $data['online_url'] ?? null,
            'starts_at' => $starts,
            'ends_at' => $starts->copy()->addMinutes((int) $data['minutes']),
        ]);

        return back()->with('notice', __('Saved.'));
    }

    public function cancelSession(Request $request, int $id, int $sessionId): RedirectResponse
    {
        $this->club($request, $id)->sessions()->where('status', 'planned')->findOrFail($sessionId)->update(['status' => 'cancelled']);

        return back()->with('notice', __('Saved.'));
    }

    /** Saves who came. A meeting whose attendance is taken counts as held. */
    public function attendance(Request $request, int $id, int $sessionId): RedirectResponse
    {
        $club = $this->club($request, $id);
        $session = $club->sessions()->where('status', '!=', 'cancelled')->where('starts_at', '<=', now())->findOrFail($sessionId);
        $marks = $request->validate(['marks' => 'required|array|max:2000', 'marks.*' => [Rule::in(['present', 'late', 'absent'])]])['marks'];
        $known = $session->course_id
            ? ClubEnrolment::where('course_id', $session->course_id)->whereIn('status', ['enrolled', 'completed'])->pluck('user_id')
            : $club->members()->where('status', 'active')->pluck('user_id');

        DB::transaction(function () use ($request, $session, $marks, $known) {
            DB::table('club_attendance')->upsert(
                $known->filter(fn (int $user) => isset($marks[$user]))->map(fn (int $user) => [
                    'session_id' => $session->id, 'user_id' => $user, 'status' => $marks[$user], 'marked_by' => $request->user()->id, 'created_at' => now(),
                ])->values()->all(),
                ['session_id', 'user_id'],
                ['status', 'marked_by'],
            );
            $session->update(['status' => 'held']);
        });

        return back()->with('notice', __('Saved.'));
    }

    /** Gives a certificate to everyone who came often enough. Running it again only adds people who were missed. */
    public function certificates(Request $request, int $id, int $courseId): RedirectResponse
    {
        $course = $this->club($request, $id)->courses()->where('status', 'finished')->findOrFail($courseId);

        $given = DB::transaction(function () use ($course) {
            $fitting = $course->enrolments()->where('status', 'enrolled')->lockForUpdate()->get()
                ->filter(fn (ClubEnrolment $item) => $course->attendanceOf($item->user_id) >= $course->min_attendance_percent);
            $fitting->each(fn (ClubEnrolment $item) => $item->update(['status' => 'completed', 'certificate_code' => Str::random(26), 'certificate_issued_at' => now()]));
            ActivityLog::record('club.certificates', $course, ['count' => $fitting->count()]);

            return $fitting->count();
        });

        return back()->with('notice', __(':count certificates given.', ['count' => $given]));
    }

    public function material(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['title' => 'required|string|max:200', 'url' => 'required|url:https,http|max:500']);
        $this->club($request, $id)->materials()->create([...$data, 'added_by' => $request->user()->id]);

        return back()->with('notice', __('Saved.'));
    }

    public function removeMaterial(Request $request, int $id, int $materialId): RedirectResponse
    {
        $this->club($request, $id)->materials()->findOrFail($materialId)->delete();

        return back()->with('notice', __('Removed.'));
    }

    private function club(Request $request, int $id): Club
    {
        $club = Club::findOrFail($id);
        abort_unless($club->isRunBy($request->user()), 403);

        return $club;
    }

    private function mayChoose(Request $request, Club $club): bool
    {
        $mine = $club->membershipOf($request->user());

        return $request->user()->hasRole('super_admin') || ($mine?->status === 'active' && $mine->role === 'president');
    }
}
