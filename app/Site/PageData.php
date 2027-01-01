<?php

namespace App\Site;

use App\Models\Batch;
use App\Models\Event;
use App\Models\Photo;
use App\Models\Post;
use App\Models\User;

/** Facts that sections show but nobody types, such as how many people have joined each batch. */
class PageData
{
    public function __construct(private Modules $modules) {}

    /**
     * @param  list<string>|null  $sections  the kinds of section on the page, or null for all of them
     * @return array<string, mixed>
     */
    public function all(?User $viewer = null, ?array $sections = null): array
    {
        $souvenir = fn (string $section) => ($sections === null || in_array($section, $sections, true)) && $this->modules->allows('souvenir', $viewer);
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
            'seats' => $event->seat_limit === null ? null : max(0, $event->seat_limit - $event->seatsTaken()),
            'writings' => $souvenir('writings')
                ? Post::shown('souvenir')->with('user.profile', 'batch')->latest('published_at')->latest('id')->limit(8)->get()->map->line()
                : [],
            'photos' => $souvenir('gallery')
                ? Photo::shown()->with('batch')->latest('published_at')->latest('id')->limit(10)->get()->map->shape()
                : [],
            'limits' => config('reunion.limits'),
        ];
    }
}
