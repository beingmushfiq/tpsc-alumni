<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AidApplication extends Model
{
    protected $fillable = ['fund_id', 'submitted_by', 'applicant_name', 'details', 'amount_requested', 'amount_approved', 'status', 'reviewed_by'];

    protected $attributes = ['status' => 'submitted'];

    protected function casts(): array
    {
        return ['details' => 'encrypted'];
    }

    public function fund(): BelongsTo
    {
        return $this->belongsTo(Fund::class);
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by')->withTrashed();
    }
}
