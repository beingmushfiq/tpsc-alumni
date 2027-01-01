<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Ticket extends Model
{
    public $timestamps = false;

    protected $fillable = ['attendee_id', 'code', 'status', 'issued_at', 'voided_at'];

    protected function casts(): array
    {
        return ['issued_at' => 'datetime', 'voided_at' => 'datetime'];
    }

    public function attendee(): BelongsTo
    {
        return $this->belongsTo(Attendee::class);
    }
}
