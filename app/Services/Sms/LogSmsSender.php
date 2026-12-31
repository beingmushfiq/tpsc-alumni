<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Log;

/** Used until an SMS provider is chosen. Nothing leaves the server. */
class LogSmsSender implements SmsSender
{
    public function send(string $phone, string $message): void
    {
        Log::info("SMS to {$phone}: {$message}");
    }
}
