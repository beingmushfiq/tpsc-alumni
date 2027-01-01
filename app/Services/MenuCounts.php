<?php

namespace App\Services;

use App\Models\BloodRequest;
use App\Models\ContentReport;
use App\Models\JobAlert;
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

        return array_filter($counts);
    }
}
