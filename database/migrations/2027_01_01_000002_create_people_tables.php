<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('schema/02_people.sql')));
    }

    public function down(): void
    {
        Schema::dropIfExists('representative_offers');
        Schema::dropIfExists('contact_requests');
        Schema::dropIfExists('role_assignments');
        Schema::dropIfExists('profiles');
        Schema::dropIfExists('batches');
        Schema::dropIfExists('phone_codes');
        Schema::dropIfExists('users');
    }
};
