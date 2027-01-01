<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BloodRequest extends Model
{
    protected $fillable = ['user_id', 'blood_group', 'bags', 'hospital', 'district', 'area', 'contact_phone', 'needed_by', 'note', 'status'];

    protected function casts(): array
    {
        return ['needed_by' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function responses(): HasMany
    {
        return $this->hasMany(BloodResponse::class);
    }

    public static function open(): Builder
    {
        return static::where('status', 'open')->where('needed_by', '>', now())->whereHas('user', fn ($query) => $query->where('status', 'active'));
    }

    public function isOpen(): bool
    {
        return $this->status === 'open' && $this->needed_by->isFuture();
    }

    /** What to show: a request whose time has passed is over, even if nobody closed it. */
    public function state(): string
    {
        return $this->status === 'open' && ! $this->isOpen() ? 'expired' : $this->status;
    }

    public function agreed(): int
    {
        return $this->responses->whereIn('status', ['accepted', 'donated'])->count();
    }
}
