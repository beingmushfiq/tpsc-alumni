<?php

namespace App\Http\Controllers;

use App\Models\Batch;
use App\Models\Event;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function show(): Response
    {
        $event = Event::reunion();

        return Inertia::render('home', [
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
            'contactPhone' => Setting::read('contact_phone'),
        ]);
    }

    public function locale(Request $request): RedirectResponse
    {
        $locale = $request->validate(['locale' => 'required|in:bn,en'])['locale'];
        $request->session()->put('locale', $locale);
        $request->user()?->update(['locale' => $locale]);

        return back();
    }
}
