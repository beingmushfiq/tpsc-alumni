<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class ClubCourse extends Model
{
    protected $fillable = ['club_id', 'title', 'about', 'trainer_name', 'fee', 'seat_limit', 'min_attendance_percent', 'status'];

    protected $attributes = ['status' => 'open', 'fee' => 0, 'min_attendance_percent' => 80];

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }

    public function enrolments(): HasMany
    {
        return $this->hasMany(ClubEnrolment::class, 'course_id');
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(ClubSession::class, 'course_id');
    }

    /** The share of the held classes this person came to. Coming late still counts. */
    public function attendanceOf(int $userId): int
    {
        $held = $this->sessions()->where('status', 'held')->pluck('id');

        if ($held->isEmpty()) {
            return 0;
        }

        $came = DB::table('club_attendance')->whereIn('session_id', $held)->where('user_id', $userId)->whereIn('status', ['present', 'late'])->count();

        return (int) floor($came * 100 / $held->count());
    }

    public function seatsLeft(): ?int
    {
        return $this->seat_limit === null ? null : max(0, $this->seat_limit - $this->enrolments()->whereIn('status', ['awaiting_payment', 'enrolled', 'completed'])->count());
    }
}
