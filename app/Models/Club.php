<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Club extends Model
{
    public const CATEGORIES = ['skill', 'language', 'literature', 'debate', 'science_tech', 'sports', 'arts', 'photography', 'volunteering', 'career', 'other'];

    protected $fillable = ['slug', 'name_bn', 'name_en', 'category', 'about', 'join_rule', 'status'];

    protected $attributes = ['status' => 'active', 'join_rule' => 'open'];

    public function members(): HasMany
    {
        return $this->hasMany(ClubMember::class);
    }

    public function courses(): HasMany
    {
        return $this->hasMany(ClubCourse::class);
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(ClubSession::class);
    }

    public function materials(): HasMany
    {
        return $this->hasMany(ClubMaterial::class);
    }

    public static function active(): Builder
    {
        return static::where('status', 'active');
    }

    public function membershipOf(User $user): ?ClubMember
    {
        return $this->members()->where('user_id', $user->id)->first();
    }

    /** Officers of the club, and every super admin, may run it. */
    public function isRunBy(User $user): bool
    {
        return $user->hasRole('super_admin')
            || $this->members()->where('user_id', $user->id)->where('status', 'active')->whereIn('role', ClubMember::OFFICERS)->exists();
    }

    /** @return array{bn: string, en: string} */
    public function name(): array
    {
        return ['bn' => $this->name_bn, 'en' => $this->name_en];
    }
}
