<?php

namespace App\Site;

use App\Models\Batch;
use App\Models\Event;

/** Facts that sections show but nobody types, such as how many people have joined each batch. */
class PageData
{
    /** @return array<string, mixed> */
    public function all(): array
    {
        $event = Event::reunion();

        return [
            // Counts only: names are for approved members.
            'counts' => (object) Batch::where('exam', 'SSC')
                ->withCount(['profiles' => fn ($query) => $query->where('approval', 'approved')])
                ->get()
                ->where('profiles_count', '>', 0)
                ->pluck('profiles_count', 'year')
                ->all(),
            'open' => $event->isOpen(),
            'date' => $event->starts_at?->timezone('Asia/Dhaka')->format('Y-m-d'),
            'closes' => $event->registration_closes_at?->timezone('Asia/Dhaka')->format('Y-m-d'),
            'limits' => config('reunion.limits'),
        ];
    }
}
