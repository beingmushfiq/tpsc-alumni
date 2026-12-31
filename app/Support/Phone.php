<?php

namespace App\Support;

class Phone
{
    /** Returns the number in international format, or null when it cannot be a mobile number. */
    public static function normalize(?string $input): ?string
    {
        $phone = strtr((string) $input, array_combine(mb_str_split('০১২৩৪৫৬৭৮৯'), range('0', '9')));
        $phone = preg_replace('/[\s().-]+/', '', $phone);

        if (preg_match('/^(?:\+?88)?(01[3-9]\d{8})$/', $phone, $match)) {
            return '+88'.$match[1];
        }

        // Alumni abroad type their number with + and the country code.
        return preg_match('/^\+(?!880)[1-9]\d{7,14}$/', $phone) ? $phone : null;
    }
}
