<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('schema/04_events.sql')));
    }

    public function down(): void
    {
        Schema::dropIfExists('check_ins');
        Schema::dropIfExists('tickets');
        Schema::dropIfExists('attendees');
        Schema::dropIfExists('registrations');
        Schema::dropIfExists('event_prices');
        Schema::dropIfExists('events');
    }
};
