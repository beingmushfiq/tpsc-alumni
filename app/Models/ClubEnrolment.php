<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ClubEnrolment extends Model
{
    protected $fillable = ['course_id', 'user_id', 'status', 'certificate_code', 'certificate_issued_at'];

    protected function casts(): array
    {
        return ['certificate_issued_at' => 'datetime'];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(ClubCourse::class, 'course_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class, 'enrolment_id');
    }
}
