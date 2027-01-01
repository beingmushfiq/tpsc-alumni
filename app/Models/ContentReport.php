<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ContentReport extends Model
{
    protected $fillable = ['user_id', 'subject_type', 'subject_id', 'reason', 'status', 'handled_by'];
}
