<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('schema/10_site.sql')));
    }

    public function down(): void
    {
        Schema::dropIfExists('site_versions');
        Schema::dropIfExists('site_documents');
    }
};
