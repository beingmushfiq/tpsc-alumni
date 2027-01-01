<?php

namespace Tests;

use App\Services\Sms\SmsSender;

class FakeSms implements SmsSender
{
    /** @var list<array{string, string}> */
    public array $sent = [];

    public function send(string $phone, string $message): void
    {
        $this->sent[] = [$phone, $message];
    }

    public function lastCode(): string
    {
        preg_match('/\d{6}/', end($this->sent)[1], $match);

        return $match[0];
    }
}
