<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\AidApplication;
use App\Models\Attendee;
use App\Models\ContactRequest;
use App\Models\Photo;
use App\Models\Post;
use App\Models\Registration;
use App\Models\RepresentativeOffer;
use App\Models\RoleAssignment;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Deletes a member. Payments must stay in the association's accounts, so the account becomes an
 * empty shell without a name, number or photo, and the payments point to that.
 */
class AccountRemoval
{
    /** Why the account cannot be deleted now, or null when it can. */
    public function obstacle(User $user, bool $lock = false): ?string
    {
        $registrations = $user->registrations()->with('event')->whereIn('status', Registration::HOLDING);

        if (($lock ? $registrations->lockForUpdate() : $registrations)->get()->contains(fn (Registration $item) => $item->status === 'cancelling' || ! $item->event->isOver())) {
            return 'registration';
        }

        $admins = RoleAssignment::where('role', 'super_admin');
        $admins = ($lock ? $admins->lockForUpdate() : $admins)->pluck('user_id');

        return $admins->all() === [$user->id] ? 'admin' : null;
    }

    public function remove(User $user): void
    {
        $files = DB::transaction(function () use ($user) {
            $user = User::lockForUpdate()->findOrFail($user->id);

            match ($this->obstacle($user, lock: true)) {
                'registration' => throw ValidationException::withMessages(['delete' => __('Cancel your reunion registration first, or wait until the reunion is over.')]),
                'admin' => throw ValidationException::withMessages(['delete' => __('The last full admin cannot be removed.')]),
                default => null,
            };

            $profile = $user->profile;
            $posts = Post::where('user_id', $user->id)->get();
            $pictures = Photo::where('user_id', $user->id)->get();
            $files = [$profile->photo_path, ...$posts->pluck('cover_path'), ...$pictures->flatMap->files()];
            $phone = $user->phone;

            // Tickets and payments stay for the counts at the gate and the accounts, without names.
            $user->registrations()->whereDoesntHave('payments')->whereDoesntHave('attendees', fn ($query) => $query->has('tickets'))->delete();
            $kept = $user->registrations()->pluck('id');
            Attendee::whereIn('registration_id', $kept)->update(['name' => '—']);
            $user->registrations()->where('status', 'draft')->update(['status' => 'cancelled']);
            DB::table('payments')->where('user_id', $user->id)->update(['sender_phone' => null]);

            RoleAssignment::where('user_id', $user->id)->delete();
            RepresentativeOffer::where('user_id', $user->id)->delete();
            ContactRequest::where('from_user_id', $user->id)->orWhere('to_user_id', $user->id)->delete();
            Post::whereKey($posts->modelKeys())->delete();
            Photo::whereKey($pictures->modelKeys())->delete();
            foreach (['donor_profiles', 'blood_requests', 'job_posts', 'saved_jobs', 'job_alerts', 'content_reports', 'mentor_requests', 'mentor_offers', 'club_members', 'club_attendance'] as $table) {
                DB::table($table)->where('user_id', $user->id)->delete();
            }

            // Questions and answers stay for the others, without a name. Gifts stay in the accounts, unnamed.
            DB::table('questions')->where('user_id', $user->id)->update(['user_id' => null]);
            DB::table('answers')->where('user_id', $user->id)->update(['user_id' => null]);
            DB::table('donations')->where('user_id', $user->id)->update(['is_anonymous' => true]);
            DB::table('club_enrolments')->where('user_id', $user->id)->whereNotExists(fn ($query) => $query->from('payments')->whereColumn('enrolment_id', 'club_enrolments.id'))->delete();
            DB::table('club_enrolments')->where('user_id', $user->id)->update(['certificate_code' => null]);
            AidApplication::where('submitted_by', $user->id)->where('status', '!=', 'paid')->delete();
            AidApplication::where('submitted_by', $user->id)->get()->each->update(['applicant_name' => '—', 'details' => '']);

            DB::table('blood_responses')->where('donor_id', $user->id)->delete();
            $user->notifications()->delete();
            DB::table('phone_codes')->where('phone', $phone)->delete();
            DB::table('sessions')->where('user_id', $user->id)->delete();

            $profile->forceFill([
                'name_bn' => 'মুছে ফেলা সদস্য', 'name_en' => 'Deleted member',
                ...array_fill_keys(['study_group', 'photo_path', 'profession', 'organization', 'city', 'bio', 'answers'], null),
                'phone_visibility' => 'request', 'email_visibility' => 'request', 'approval' => 'rejected',
            ])->save();
            $user->forceFill([
                'phone' => "deleted-{$user->id}",
                ...array_fill_keys(['phone_verified_at', 'username', 'email', 'google_id', 'password', 'remember_token'], null),
            ])->save();
            $user->delete();

            ActivityLog::record('member.deleted', $profile);
            ActivityLog::where('user_id', $user->id)->update(['ip_address' => null]);

            return array_values(array_filter($files));
        });

        Storage::disk('local')->delete($files);
    }
}
