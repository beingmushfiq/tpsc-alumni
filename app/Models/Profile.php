<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Profile extends Model
{
    protected $primaryKey = 'user_id';

    public $incrementing = false;

    protected $fillable = ['batch_id', 'name_bn', 'name_en', 'study_group', 'profession', 'organization', 'city', 'country', 'bio', 'phone_visibility', 'email_visibility'];

    protected function casts(): array
    {
        return ['approved_at' => 'datetime', 'answers' => 'array'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    /** The end of the address changes with the photo, so browsers never show an old one. */
    public function photoUrl(): ?string
    {
        return $this->photo_path ? "/photos/{$this->user_id}?v=".substr(md5($this->photo_path), 0, 8) : null;
    }

    public function displayName(): string
    {
        [$first, $second] = app()->getLocale() === 'en' ? [$this->name_en, $this->name_bn] : [$this->name_bn, $this->name_en];

        return $first ?: $second;
    }
}
