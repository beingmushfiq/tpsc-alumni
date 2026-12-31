<?php

namespace App\Site;

use App\Models\User;

/** Which parts of the platform are switched on, and for whom. */
class Modules
{
    public function __construct(private SiteContent $site) {}

    public function allows(string $module, ?User $user): bool
    {
        $setting = $this->site->get('modules')[$module] ?? null;

        if (! ($setting['on'] ?? false)) {
            return false;
        }

        return $setting['who'] === 'everyone'
            || ($user?->hasRole('super_admin') ?? false)
            || match ($setting['who']) {
                'members' => $user?->isApproved() ?? false,
                'batch' => ($user?->isApproved() ?? false) && $user->profile->batch->year === $setting['year'],
                default => $user?->hasRole('event_manager') ?? false,
            };
    }

    /** @return list<string> */
    public function openTo(?User $user): array
    {
        return array_values(array_filter(array_keys($this->site->get('modules')), fn (string $module) => $this->allows($module, $user)));
    }

    public function needsSignIn(string $module): bool
    {
        $setting = $this->site->get('modules')[$module] ?? null;

        return ($setting['on'] ?? false) && $setting['who'] !== 'everyone';
    }
}
