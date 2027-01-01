<?php

use Illuminate\Support\Facades\Schedule;

// Needs the server's cron to run "php artisan schedule:run" every minute.
Schedule::command('members:remind')->dailyAt('10:00')->timezone('Asia/Dhaka')->withoutOverlapping();
