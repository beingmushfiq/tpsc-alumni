<?php

namespace Database\Factories;

use App\Models\Batch;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<User> */
class UserFactory extends Factory
{
    public function definition(): array
    {
        return [
            'phone' => '+88017'.fake()->unique()->numerify('########'),
            'phone_verified_at' => now(),
            'password' => 'password',
        ];
    }

    public function member(int $year = 2005, string $approval = 'approved'): static
    {
        return $this->afterCreating(function (User $user) use ($year, $approval) {
            $profile = new Profile(['name_bn' => 'সদস্য '.$user->id, 'batch_id' => Batch::firstOrCreate(['exam' => 'SSC', 'year' => $year])->id]);
            $profile->forceFill(['user_id' => $user->id, 'approval' => $approval])->save();
        });
    }

    public function role(string $role, ?int $year = null): static
    {
        return $this->afterCreating(fn (User $user) => $user->roles()->create([
            'role' => $role,
            'batch_id' => $year ? Batch::firstOrCreate(['exam' => 'SSC', 'year' => $year])->id : null,
        ]));
    }
}
