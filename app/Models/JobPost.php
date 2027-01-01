<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class JobPost extends Model
{
    public const TYPES = ['full_time', 'part_time', 'internship', 'contract', 'remote'];

    protected $fillable = ['user_id', 'title', 'company', 'city', 'field', 'type', 'description', 'how_to_apply', 'deadline', 'status'];

    protected $attributes = ['status' => 'open'];

    protected function casts(): array
    {
        return ['deadline' => 'date:Y-m-d'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function savers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'saved_jobs');
    }

    /** The deadline day itself still counts. */
    public static function open(): Builder
    {
        return static::where('status', 'open')
            ->where('deadline', '>=', now('Asia/Dhaka')->format('Y-m-d'))
            ->whereHas('user', fn ($query) => $query->where('status', 'active'));
    }

    public function state(): string
    {
        return $this->status === 'open' && $this->deadline->format('Y-m-d') < now('Asia/Dhaka')->format('Y-m-d') ? 'closed' : $this->status;
    }

    /** @return array<string, mixed> */
    public function line(): array
    {
        return [
            ...$this->only(['id', 'title', 'company', 'city', 'field', 'type']),
            'deadline' => $this->deadline->format('Y-m-d'),
            'state' => $this->state(),
            'at' => $this->created_at->toIso8601String(),
        ];
    }
}
