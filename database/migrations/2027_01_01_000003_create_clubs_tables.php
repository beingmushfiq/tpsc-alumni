<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('schema/03_clubs.sql')));
    }

    public function down(): void
    {
        Schema::dropIfExists('club_materials');
        Schema::dropIfExists('club_attendance');
        Schema::dropIfExists('club_sessions');
        Schema::dropIfExists('club_enrolments');
        Schema::dropIfExists('club_courses');
        Schema::dropIfExists('club_members');
        Schema::dropIfExists('clubs');
    }
};
