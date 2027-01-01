<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MentorOffer extends Model
{
    protected $fillable = ['user_id', 'topic', 'details', 'is_open'];

    protected $attributes = ['is_open' => true];

    protected function casts(): array
    {
        return ['is_open' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function requests(): HasMany
    {
        return $this->hasMany(MentorRequest::class);
    }

    /** Offers from people who still have an account. */
    public static function open(): Builder
    {
        return static::where('is_open', true)->whereHas('user', fn ($query) => $query->where('status', 'active'));
    }
}
