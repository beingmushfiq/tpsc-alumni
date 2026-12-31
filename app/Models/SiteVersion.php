<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SiteVersion extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['doc_key', 'content', 'published_by'];

    protected function casts(): array
    {
        return ['content' => 'array'];
    }

    public function publisher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'published_by')->withTrashed();
    }
}
