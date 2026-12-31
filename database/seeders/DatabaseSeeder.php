<?php

namespace Database\Seeders;

use App\Models\Batch;
use App\Models\Profile;
use App\Models\RoleAssignment;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Sample people for trying the platform on a developer's machine. The password for all is "password". */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        abort_if(app()->isProduction(), 1, 'Sample people do not belong on the live site.');

        $people = [
            ['+8801700000001', 'নমুনা অ্যাডমিন', 1998, 'approved', ['super_admin', 'treasurer']],
            ['+8801700000002', 'নমুনা ব্যাচ প্রতিনিধি', 2005, 'approved', ['batch_representative']],
            ['+8801700000003', 'নমুনা গেট স্বেচ্ছাসেবক', 2019, 'approved', ['gate_volunteer']],
            ['+8801700000004', 'রহিম উদ্দিন', 2005, 'pending', []],
            ['+8801700000005', 'সালমা আক্তার', 1998, 'approved', []],
        ];

        foreach ($people as [$phone, $name, $year, $approval, $roles]) {
            $user = User::create(['phone' => $phone, 'phone_verified_at' => now(), 'password' => 'password']);
            $batch = Batch::firstOrCreate(['exam' => 'SSC', 'year' => $year]);
            $profile = new Profile(['name_bn' => $name, 'batch_id' => $batch->id, 'city' => 'টঙ্গী', 'profession' => 'শিক্ষক']);
            $profile->forceFill(['user_id' => $user->id, 'approval' => $approval])->save();

            foreach ($roles as $role) {
                RoleAssignment::create(['user_id' => $user->id, 'role' => $role, 'batch_id' => $role === 'batch_representative' ? $batch->id : null]);
            }
        }
    }
}
