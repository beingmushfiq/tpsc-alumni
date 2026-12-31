<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, SoftDeletes;

    protected $fillable = ['phone', 'phone_verified_at', 'email', 'password', 'locale'];

    protected $hidden = ['password', 'remember_token', 'google_id'];

    protected $attributes = ['status' => 'active', 'locale' => 'bn'];

    protected function casts(): array
    {
        return ['phone_verified_at' => 'datetime', 'password' => 'hashed'];
    }

    public function profile(): HasOne
    {
        return $this->hasOne(Profile::class);
    }

    public function roles(): HasMany
    {
        return $this->hasMany(RoleAssignment::class);
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(Registration::class);
    }

    public function hasRole(string ...$roles): bool
    {
        return $this->roles->whereIn('role', $roles)->isNotEmpty();
    }

    public function isApproved(): bool
    {
        return $this->profile?->approval === 'approved';
    }

    /** Batches this person may approve. Null means every batch. */
    public function approvableBatchIds(): ?array
    {
        if ($this->hasRole('super_admin')) {
            return null;
        }

        return $this->roles->where('role', 'batch_representative')->pluck('batch_id')->all();
    }

    /** How many members wait for this person's approval. */
    public function waitingForApproval(): int
    {
        $batchIds = $this->approvableBatchIds();

        return $batchIds === [] ? 0 : Profile::where('approval', 'pending')
            ->whereHas('user')
            ->where('user_id', '!=', $this->id)
            ->when($batchIds !== null, fn ($query) => $query->whereIn('batch_id', $batchIds))
            ->count();
    }
}
