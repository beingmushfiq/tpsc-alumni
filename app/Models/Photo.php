<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One gallery photo, stored large for looking and small for lists. */
class Photo extends Model
{
    protected $fillable = ['album_id', 'batch_id', 'user_id', 'path', 'width', 'height', 'caption', 'taken_year', 'status', 'reason', 'reviewed_by', 'published_at'];

    protected function casts(): array
    {
        return ['published_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    public function album(): BelongsTo
    {
        return $this->belongsTo(Album::class);
    }

    public static function shown(): Builder
    {
        return static::where('status', 'published');
    }

    public function smallPath(): string
    {
        return str_replace('.jpg', '-s.jpg', $this->path);
    }

    /** @return list<string> */
    public function files(): array
    {
        return [$this->path, $this->smallPath()];
    }

    /** @return array<string, mixed> */
    public function shape(): array
    {
        return [
            ...$this->only(['id', 'width', 'height', 'caption']),
            'taken' => $this->taken_year,
            'year' => $this->batch?->year,
        ];
    }
}
