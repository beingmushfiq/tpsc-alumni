<?php

namespace App\Http\Controllers;

use App\Models\BloodRequest;
use App\Models\DonorProfile;
use App\Models\JobPost;
use App\Models\Photo;
use App\Models\Post;
use App\Models\Profile;
use App\Services\AccountRemoval;
use App\Services\MemberPhoto;
use App\Services\Pictures;
use App\Site\Answers;
use App\Site\ScreenText;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as Screen;
use Symfony\Component\HttpFoundation\Response as AnyResponse;

/** What a member can do with their own information: show a face, take a copy, or delete it all. */
class MyDataController extends Controller
{
    public function show(Request $request, AccountRemoval $removal): Screen
    {
        return Inertia::render('data', [
            'obstacle' => $removal->obstacle($request->user()),
            'hasPassword' => $request->user()->password !== null,
        ]);
    }

    public function savePhoto(Request $request, MemberPhoto $photos): RedirectResponse
    {
        $request->validate(['photo' => 'required|'.Pictures::RULES]);
        $photos->save($request->user()->profile, $request->file('photo'));

        return back()->with('notice', __('Saved.'));
    }

    public function removePhoto(Request $request, MemberPhoto $photos): RedirectResponse
    {
        $photos->remove($request->user()->profile);

        return back()->with('notice', __('Saved.'));
    }

    public function photo(Request $request, int $userId, MemberPhoto $photos): AnyResponse
    {
        $profile = Profile::whereHas('user', fn ($query) => $query->where('status', 'active'))->whereNotNull('photo_path')->findOrFail($userId);
        abort_unless($photos->maySee($request->user(), $profile), 404);

        return Storage::disk('local')->response($profile->photo_path, null, ['Cache-Control' => 'private, max-age=86400']);
    }

    /** One page that opens in any browser and can be printed. */
    public function download(Request $request, Answers $answers): Response
    {
        $user = $request->user()->load(['profile.batch', 'roles.batch', 'registrations.event', 'registrations.attendees.checkIn', 'registrations.payments']);
        $photo = $user->profile->photo_path ? Storage::disk('local')->get($user->profile->photo_path) : null;

        return response(view('my-data', [
            'user' => $user,
            'photo' => $photo ? 'data:image/jpeg;base64,'.base64_encode($photo) : null,
            'extra' => $answers->extra(),
            'answers' => $answers,
            'writing' => Post::where('user_id', $user->id)->get(),
            'pictures' => Photo::where('user_id', $user->id)->get(),
            'donor' => DonorProfile::find($user->id),
            'bloodRequests' => BloodRequest::where('user_id', $user->id)->get(),
            'jobs' => JobPost::where('user_id', $user->id)->get(),
            't' => ScreenText::say(...),
        ])->render(), 200, [
            'Content-Type' => 'text/html; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="my-alumni-data.html"',
            'Cache-Control' => 'no-store, private',
        ]);
    }

    public function destroy(Request $request, AccountRemoval $removal): RedirectResponse
    {
        $user = $request->user();
        $request->validate(['password' => $user->password !== null ? 'required|string' : 'nullable']);

        if ($user->password !== null && ! Hash::check($request->input('password'), $user->password)) {
            throw ValidationException::withMessages(['password' => __('The password is not right.')]);
        }

        $removal->remove($user);
        Auth::guard('web')->logoutCurrentDevice();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/')->with('notice', __('Your account and information are deleted.'));
    }
}
