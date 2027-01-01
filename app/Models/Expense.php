<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Expense extends Model
{
    protected $fillable = ['fund_id', 'event_id', 'club_id', 'title', 'amount', 'spent_on', 'recorded_by'];

    protected function casts(): array
    {
        return ['spent_on' => 'date:Y-m-d'];
    }

    public function fund(): BelongsTo
    {
        return $this->belongsTo(Fund::class);
    }
}
