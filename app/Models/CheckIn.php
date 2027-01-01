<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CheckIn extends Model
{
    public $timestamps = false;

    protected $fillable = ['ticket_id', 'attendee_id', 'gate', 'scanned_by', 'scanned_at', 'scan_key', 'tshirt_given', 'coupons_given'];

    protected function casts(): array
    {
        return ['scanned_at' => 'datetime', 'tshirt_given' => 'boolean', 'coupons_given' => 'boolean'];
    }

    public function attendee(): BelongsTo
    {
        return $this->belongsTo(Attendee::class);
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(Ticket::class);
    }
}
