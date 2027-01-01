<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClubMaterial extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['club_id', 'course_id', 'title', 'url', 'added_by'];

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }
}
