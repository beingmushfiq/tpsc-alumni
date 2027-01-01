<?php

namespace App\Console\Commands;

use App\Models\RoleAssignment;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Console\Command;

class MakeAdmin extends Command
{
    protected $signature = 'tpsc:admin {phone : The mobile number the person joined with} {--username= : The name for the super admin sign-in page}';

    protected $description = 'Give a member full admin control';

    public function handle(): int
    {
        $user = User::where('phone', Phone::normalize($this->argument('phone')))->first();

        if (! $user) {
            $this->error('Nobody has joined with this number yet.');

            return self::FAILURE;
        }

        RoleAssignment::firstOrCreate(['user_id' => $user->id, 'role' => 'super_admin', 'batch_id' => null]);

        if ($username = trim((string) $this->option('username'))) {
            if (mb_strlen($username) > 60 || User::where('username', $username)->whereKeyNot($user->id)->exists()) {
                $this->error('That username is taken or too long.');

                return self::FAILURE;
            }

            // Asked for here, so it never stands in the command history.
            $password = (string) $this->secret('Password for this account, at least 12 characters');

            if (mb_strlen($password) < 12) {
                $this->error('The password is too short.');

                return self::FAILURE;
            }

            $user->forceFill(['username' => $username, 'password' => $password])->save();
        }

        $this->info('Done.');

        return self::SUCCESS;
    }
}
