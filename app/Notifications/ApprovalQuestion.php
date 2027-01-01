<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class ApprovalQuestion extends Notification
{
    public function __construct(private string $text, private string $from) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, string> */
    public function toArray(object $notifiable): array
    {
        return ['text' => $this->text, 'from' => $this->from];
    }
}
