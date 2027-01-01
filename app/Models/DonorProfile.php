<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

class DonorProfile extends Model
{
    protected $primaryKey = 'user_id';

    public $incrementing = false;

    protected $fillable = ['user_id', 'blood_group', 'district', 'area', 'last_donated_on', 'is_available'];

    protected function casts(): array
    {
        return ['last_donated_on' => 'date:Y-m-d', 'is_available' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** The first day this donor may be asked again, or null when that is now. */
    public function restsUntil(): ?Carbon
    {
        $day = $this->last_donated_on?->copy()->addDays(config('community.blood.rest_days'));

        return $day && $day->format('Y-m-d') > now('Asia/Dhaka')->format('Y-m-d') ? $day : null;
    }

    public static function ready(): Builder
    {
        $latest = now('Asia/Dhaka')->subDays(config('community.blood.rest_days'))->format('Y-m-d');

        return static::where('is_available', true)
            ->where(fn ($query) => $query->whereNull('last_donated_on')->orWhere('last_donated_on', '<=', $latest))
            ->whereHas('user', fn ($query) => $query->where('status', 'active')->whereHas('profile', fn ($profile) => $profile->where('approval', 'approved')));
    }
}
