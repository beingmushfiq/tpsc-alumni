<?php

namespace Tests;

use App\Models\User;
use App\Services\Sms\SmsSender;
use App\Site\SiteContent;

/** For modules that start switched off, with the SMS texts kept instead of sent. */
trait OpensModules
{
    /** @var list<string> */
    private array $sent = [];

    private User $admin;

    private function open(string ...$open): void
    {
        $this->withoutVite();
        $this->mock(SmsSender::class)->shouldReceive('send')->andReturnUsing(function (string $phone, string $text) {
            $this->sent[] = "{$phone} {$text}";
        });
        $this->admin = User::factory()->member(1990)->role('super_admin')->create();
        $site = app(SiteContent::class);
        $modules = $site->get('modules');

        foreach ($open as $module) {
            $modules[$module]['on'] = true;
        }

        $site->saveDraft('modules', $modules, $site->drafts()['modules']['revision'], $this->admin->id);
        $site->publish($this->admin->id);
    }

    /** @return array<string, string> */
    private function money(string $transaction): array
    {
        return ['method' => 'bkash', 'transaction_id' => $transaction, 'sender_phone' => '01712345678'];
    }
}
