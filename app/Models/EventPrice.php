<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EventPrice extends Model
{
    public $timestamps = false;

    protected $fillable = ['event_id', 'attendee_type', 'batch_year_from', 'batch_year_to', 'amount'];
}
