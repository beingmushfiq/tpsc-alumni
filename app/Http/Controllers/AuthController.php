<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\PhoneVerification;
use App\Support\Phone;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Joining and signing in by code are the same steps: an existing number is simply signed in. */
class AuthController extends Controller
{
    public function __construct(private PhoneVerification $verification) {}

    public function join(): Response
    {
        return Inertia::render('join/phone');
    }

    public function sendCode(Request $request): RedirectResponse
    {
        $phone = $this->phoneFrom($request);
        $request->session()->put('join.phone', $phone);
        $this->verification->sendCode($phone);

        return redirect('/join/code');
    }

    public function code(Request $request): Response|RedirectResponse
    {
        $phone = $request->session()->get('join.phone');

        return $phone ? Inertia::render('join/code', ['phone' => $phone]) : redirect('/join');
    }

    public function verify(Request $request): RedirectResponse
    {
        $phone = $request->session()->get('join.phone');

        if (! $phone) {
            return redirect('/join');
        }

        $code = strtr((string) $request->input('code'), array_combine(mb_str_split('০১২৩৪৫৬৭৮৯'), range('0', '9')));

        if (! preg_match('/^\d{6}$/', $code) || ! $this->verification->check($phone, $code)) {
            throw ValidationException::withMessages(['code' => __('That code is wrong or has expired. Ask for a new one if needed.')]);
        }

        $user = User::withTrashed()->firstOrNew(['phone' => $phone]);

        if ($user->trashed()) {
            throw ValidationException::withMessages(['code' => __('This account was closed. Please contact the committee.')]);
        }

        $user->fill(['locale' => $user->exists ? $user->locale : app()->getLocale(), 'phone_verified_at' => now()])->save();
        $request->session()->forget('join.phone');

        return $this->signIn($request, $user->fresh());
    }

    public function login(): Response
    {
        return Inertia::render('login', ['byName' => app()->isLocal()]);
    }

    public function password(Request $request): RedirectResponse
    {
        // The demo people also have usernames, which work on a developer's machine only.
        $named = app()->isLocal() ? User::where('username', (string) $request->string('phone')->trim())->value('phone') : null;
        $phone = $named ?? $this->phoneFrom($request);
        $request->validate(['password' => 'required|string']);

        if (! Auth::validate(['phone' => $phone, 'password' => $request->input('password')])) {
            throw ValidationException::withMessages(['password' => __('The number or password does not match.')]);
        }

        return $this->signIn($request, User::where('phone', $phone)->firstOrFail());
    }

    public function superAdmin(): Response
    {
        return Inertia::render('superadmin');
    }

    public function superAdminPassword(Request $request): RedirectResponse
    {
        $data = $request->validate(['username' => 'required|string|max:60', 'password' => 'required|string']);
        $user = User::where('username', $data['username'])->first();

        // The same answer for everyone, so the page never says who is a super admin.
        if (! Auth::validate($data) || ! $user?->hasRole('super_admin')) {
            throw ValidationException::withMessages(['password' => __('The username or password does not match.')]);
        }

        $request->session()->put('url.intended', url('/admin'));

        return $this->signIn($request, $user);
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }

    private function signIn(Request $request, User $user): RedirectResponse
    {
        if ($user->status !== 'active') {
            throw ValidationException::withMessages(['phone' => __('This account is suspended. Please contact the committee.')]);
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        // A language picked just before signing in wins over the one kept from last time.
        if ($picked = $request->session()->get('locale')) {
            $user->update(['locale' => $picked]);
        }

        return $user->profile ? redirect()->intended('/me') : redirect('/join/profile');
    }

    private function phoneFrom(Request $request): string
    {
        return Phone::normalize($request->input('phone'))
            ?? throw ValidationException::withMessages(['phone' => __('Enter a correct mobile number. Numbers outside Bangladesh start with + and the country code.')]);
    }
}
