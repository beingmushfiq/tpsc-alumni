<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class ContentReport extends Model
{
    /** What members reported and nobody has looked at yet. */
    public static function waiting(string $type): Builder
    {
        return static::where('subject_type', $type)->where('status', 'open');
    }

    public static function file(User $user, string $type, int $id, string $reason): void
    {
        static::updateOrCreate(
            ['user_id' => $user->id, 'subject_type' => $type, 'subject_id' => $id],
            ['reason' => $reason, 'status' => 'open', 'handled_by' => null],
        );
    }

    protected $fillable = ['user_id', 'subject_type', 'subject_id', 'reason', 'status', 'handled_by'];
}
