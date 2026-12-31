<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Registration extends Model
{
    /** A place is held from the moment of payment until the money has been returned. */
    public const HOLDING = ['submitted', 'confirmed', 'cancelling'];

    protected $fillable = ['event_id', 'user_id', 'reference', 'status', 'total_amount'];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    public function attendees(): HasMany
    {
        return $this->hasMany(Attendee::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
}
