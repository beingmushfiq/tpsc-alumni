<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MentorRequest extends Model
{
    protected $fillable = ['mentor_offer_id', 'user_id', 'note', 'status'];

    protected $attributes = ['status' => 'pending'];

    public function offer(): BelongsTo
    {
        return $this->belongsTo(MentorOffer::class, 'mentor_offer_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
