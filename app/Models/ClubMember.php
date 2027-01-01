<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClubMember extends Model
{
    public const OFFICERS = ['moderator', 'secretary', 'president'];

    protected $fillable = ['club_id', 'user_id', 'role', 'status', 'term_ends_on'];

    protected $attributes = ['role' => 'member', 'status' => 'active'];

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
