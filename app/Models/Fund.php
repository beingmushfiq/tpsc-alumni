<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Fund extends Model
{
    public const TYPES = ['general', 'scholarship', 'emergency'];

    protected $fillable = ['name_bn', 'name_en', 'type', 'about', 'target_amount', 'status'];

    protected $attributes = ['type' => 'general', 'status' => 'open'];

    public function donations(): HasMany
    {
        return $this->hasMany(Donation::class);
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(Expense::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(AidApplication::class);
    }

    /** Only money the treasurer has matched counts. */
    public function raised(): int
    {
        return (int) Payment::where('status', 'confirmed')->whereHas('donation', fn ($query) => $query->where('fund_id', $this->id))->sum('amount');
    }

    public function spent(): int
    {
        return (int) $this->expenses()->sum('amount');
    }

    /** @return array{bn: string, en: string} */
    public function name(): array
    {
        return ['bn' => $this->name_bn, 'en' => $this->name_en];
    }
}
