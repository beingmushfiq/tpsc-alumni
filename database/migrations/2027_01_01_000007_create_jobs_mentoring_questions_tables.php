<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('schema/07_jobs_mentoring_questions.sql')));
    }

    public function down(): void
    {
        Schema::dropIfExists('answers');
        Schema::dropIfExists('questions');
        Schema::dropIfExists('mentor_requests');
        Schema::dropIfExists('mentor_offers');
        Schema::dropIfExists('saved_jobs');
        Schema::dropIfExists('job_posts');
    }
};
