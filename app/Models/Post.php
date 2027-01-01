<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/** Writing for the souvenir, and words about someone who has died. */
class Post extends Model
{
    protected $fillable = ['type', 'batch_id', 'user_id', 'byline', 'title', 'body', 'cover_path', 'status', 'reason', 'reviewed_by', 'published_at'];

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

    public static function shown(string $type): Builder
    {
        return static::where('type', $type)->where('status', 'published');
    }

    public function writer(): string
    {
        return $this->byline ?: ($this->user?->profile?->displayName() ?? '');
    }

    public function coverUrl(): ?string
    {
        return $this->cover_path ? "/pictures/cover/{$this->id}?v=".substr(md5($this->cover_path), 0, 8) : null;
    }

    /** @return array<string, mixed> one line of a list */
    public function line(): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'writer' => $this->writer(),
            'year' => $this->batch?->year,
            'start' => Str::limit(Str::squish($this->body), 140),
        ];
    }
}
