<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClubSession extends Model
{
    protected $fillable = ['club_id', 'course_id', 'title', 'starts_at', 'ends_at', 'place', 'online_url', 'status'];

    protected $attributes = ['status' => 'planned'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime'];
    }

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(ClubCourse::class, 'course_id');
    }
}
