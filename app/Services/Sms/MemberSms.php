<?php

namespace App\Services\Sms;

use App\Models\User;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Sends one of the SMS texts from the CMS in the member's own language. */
class MemberSms
{
    public function __construct(private SmsSender $sms) {}

    /** @param array<string, string|int> $values */
    public function send(User $user, string $id, array $values = []): void
    {
        $text = __(config("site.sms.{$id}.source"), ['name' => $user->profile?->displayName() ?? '', ...$values], $user->locale);

        try {
            $this->sms->send($user->phone, $text);
        } catch (Throwable $error) {
            // The payment or approval is already saved, so a failed SMS must not undo or hide it.
            Log::error('An SMS could not be sent.', ['message' => $id, 'user' => $user->id, 'error' => $error->getMessage()]);
        }
    }
}
