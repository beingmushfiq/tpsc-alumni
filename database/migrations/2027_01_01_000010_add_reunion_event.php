<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('events')->insert([
            'slug' => 'reunion-2027',
            'title_bn' => 'আশি বছর পূর্তির পুনর্মিলনী',
            'title_en' => '80 Year Reunion',
            'status' => 'published',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        DB::table('events')->where('slug', 'reunion-2027')->delete();
    }
};
