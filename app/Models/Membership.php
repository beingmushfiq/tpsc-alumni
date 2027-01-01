<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Membership extends Model
{
    public const PLANS = ['annual', 'lifetime'];

    protected $fillable = ['user_id', 'plan', 'amount', 'starts_on', 'ends_on', 'status'];

    protected $attributes = ['status' => 'awaiting_payment'];

    protected function casts(): array
    {
        return ['starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    /** The membership a person has today, if any. A lifetime one has no last day. */
    public static function current(User $user): ?self
    {
        $today = now('Asia/Dhaka')->format('Y-m-d');

        return static::where('user_id', $user->id)->where('status', 'active')->where(fn ($query) => $query->whereNull('ends_on')->orWhere('ends_on', '>=', $today))
            ->orderByRaw('ends_on IS NULL DESC')->orderByDesc('ends_on')->first();
    }
}
