<?php

namespace App\Services;

use App\Models\PhoneCode;
use App\Services\Sms\SmsSender;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class PhoneVerification
{
    private const MAX_ATTEMPTS = 5;

    private const MINUTES_VALID = 5;

    public function __construct(private SmsSender $sms) {}

    public function sendCode(string $phone): void
    {
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        PhoneCode::where('phone', $phone)->whereNull('used_at')->update(['used_at' => now()]);
        PhoneCode::create([
            'phone' => $phone,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(self::MINUTES_VALID),
        ]);

        $this->sms->send($phone, __('Your Tongi Pilot Alumni code is :code. Do not share it.', ['code' => $code]));
    }

    public function check(string $phone, string $code): bool
    {
        return DB::transaction(function () use ($phone, $code) {
            $record = PhoneCode::where('phone', $phone)
                ->whereNull('used_at')
                ->where('expires_at', '>', now())
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $record || $record->attempts >= self::MAX_ATTEMPTS) {
                return false;
            }

            if (! Hash::check($code, $record->code_hash)) {
                $record->increment('attempts');

                return false;
            }

            $record->forceFill(['used_at' => now()])->save();

            return true;
        });
    }
}
