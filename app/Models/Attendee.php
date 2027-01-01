<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Attendee extends Model
{
    protected $fillable = ['type', 'name', 'tshirt_size', 'food_choice', 'price'];

    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }

    public function tickets(): HasMany
    {
        return $this->hasMany(Ticket::class);
    }

    public function validTicket(): HasOne
    {
        return $this->hasOne(Ticket::class)->where('status', 'valid');
    }

    public function checkIn(): HasOne
    {
        return $this->hasOne(CheckIn::class);
    }
}
