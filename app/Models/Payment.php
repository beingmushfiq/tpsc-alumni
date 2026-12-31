<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = ['user_id', 'registration_id', 'method', 'transaction_id', 'sender_phone', 'amount', 'status', 'reason', 'reviewed_by', 'reviewed_at', 'refund_reference', 'refunded_by', 'refunded_at'];

    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime', 'refunded_at' => 'datetime'];
    }

    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
