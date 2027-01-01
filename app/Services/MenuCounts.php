<?php

namespace App\Services;

use App\Http\Controllers\QuestionController;
use App\Models\AidApplication;
use App\Models\BloodRequest;
use App\Models\ClubMember;
use App\Models\ContentReport;
use App\Models\JobAlert;
use App\Models\MentorRequest;
use App\Models\Payment;
use App\Models\Photo;
use App\Models\Post;
use App\Models\User;
use App\Site\Modules;

/** How many things wait for a person behind each menu line. */
class MenuCounts
{
    public function __construct(private Modules $modules) {}

    /** @return array<string, int> */
    public function for(User $user): array
    {
        $admin = $user->hasRole('super_admin');
        $counts = ['/approvals' => $user->waitingForApproval()];

        if ($admin) {
            $counts['/review'] = Post::where('status', 'submitted')->count() + Photo::where('status', 'submitted')->count();
        }

        if ($user->isApproved() && $this->modules->allows('blood', $user)) {
            $counts['/blood'] = BloodRequest::open()->whereHas('responses', fn ($query) => $query->where('donor_id', $user->id)->where('status', 'alerted'))->count();
        }

        if ($user->isApproved() && $this->modules->allows('jobs', $user)) {
            $counts['/jobs'] = JobAlert::find($user->id)?->newJobs()->count() ?? 0;
            $counts['/jobs'] += $admin ? ContentReport::where('subject_type', 'job')->where('status', 'open')->distinct()->count('subject_id') : 0;
        }

        if ($user->isApproved() && $this->modules->allows('mentoring', $user)) {
            $counts['/mentors'] = MentorRequest::where('status', 'pending')->whereHas('offer', fn ($query) => $query->where('user_id', $user->id))->count();
            $counts['/questions'] = $admin ? QuestionController::reported() : 0;
        }

        if ($user->isApproved() && $this->modules->allows('clubs', $user)) {
            $run = ClubMember::where('user_id', $user->id)->where('status', 'active')->whereIn('role', ClubMember::OFFICERS)->pluck('club_id');
            $counts['/clubs'] = $run->isEmpty() ? 0 : ClubMember::whereIn('club_id', $run)->where('status', 'pending')->count();
        }

        if ($user->hasRole('treasurer')) {
            $counts['/money'] = Payment::where('status', 'submitted')->count();
        }

        if ($admin || $user->hasRole('treasurer')) {
            $counts['/funds'] = AidApplication::whereIn('status', [...($admin ? ['submitted', 'reviewing'] : []), ...($user->hasRole('treasurer') ? ['approved'] : [])])->count();
        }

        return array_filter($counts);
    }
}
