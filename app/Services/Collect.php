<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\Setting;
use App\Support\Phone;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Notes money that someone says they sent by bKash or Nagad. A treasurer matches it afterwards. */
class Collect
{
    /** @return array<string, string> the numbers money may be sent to */
    public static function numbers(): array
    {
        return array_filter(['bkash' => Setting::read('bkash_number'), 'nagad' => Setting::read('nagad_number')]);
    }

    /**
     * @param  Closure(): array<string, int>  $subject  saves what is being paid for, and returns the amount and its column
     */
    public static function take(Request $request, Closure $subject): Payment
    {
        $data = $request->validate([
            'method' => ['required', Rule::in(['bkash', 'nagad'])],
            'transaction_id' => ['required', 'string', 'regex:/^[A-Za-z0-9]{6,20}$/'],
            'sender_phone' => 'required|string|max:30',
        ]);
        $sender = Phone::normalize($data['sender_phone'])
            ?? throw ValidationException::withMessages(['sender_phone' => __('Enter a correct mobile number.')]);

        if (! isset(self::numbers()[$data['method']])) {
            throw ValidationException::withMessages(['method' => __('This payment method is not available.')]);
        }

        try {
            return DB::transaction(fn () => Payment::create([
                ...$subject(),
                'user_id' => $request->user()?->id,
                'method' => $data['method'],
                'transaction_id' => strtoupper($data['transaction_id']),
                'sender_phone' => $sender,
            ]), attempts: 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['transaction_id' => __('This transaction ID has already been used. Please check it again.')]);
        }
    }
}
