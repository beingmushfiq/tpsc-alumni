<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Batch extends Model
{
    public const FIRST_YEAR = 1947;

    public static function lastYear(): int
    {
        return max(2027, now('Asia/Dhaka')->year);
    }

    public $timestamps = false;

    protected $fillable = ['exam', 'year'];

    public function profiles(): HasMany
    {
        return $this->hasMany(Profile::class);
    }
}
