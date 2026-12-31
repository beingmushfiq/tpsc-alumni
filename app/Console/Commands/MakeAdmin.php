<?php

namespace App\Console\Commands;

use App\Models\RoleAssignment;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Console\Command;

class MakeAdmin extends Command
{
    protected $signature = 'tpsc:admin {phone : The mobile number the person joined with}';

    protected $description = 'Give a member full admin control';

    public function handle(): int
    {
        $user = User::where('phone', Phone::normalize($this->argument('phone')))->first();

        if (! $user) {
            $this->error('Nobody has joined with this number yet.');

            return self::FAILURE;
        }

        RoleAssignment::firstOrCreate(['user_id' => $user->id, 'role' => 'super_admin', 'batch_id' => null]);
        $this->info('Done.');

        return self::SUCCESS;
    }
}
