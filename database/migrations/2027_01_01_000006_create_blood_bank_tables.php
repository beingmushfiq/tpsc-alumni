<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('schema/06_blood_bank.sql')));
    }

    public function down(): void
    {
        Schema::dropIfExists('blood_responses');
        Schema::dropIfExists('blood_requests');
        Schema::dropIfExists('donor_profiles');
    }
};
