<?php

namespace App\Site;

/**
 * Every word on the screens. lang/screens.json holds the starting texts, and a super admin's own
 * wording from the CMS is laid over them.
 */
class ScreenText
{
    /** @return array<string, array{bn: string, en: string}> */
    public static function defaults(): array
    {
        static $texts = null;

        return $texts ??= [...json_decode(file_get_contents(lang_path('screens.json')), true, flags: JSON_THROW_ON_ERROR), ...self::notices()];
    }

    /** One text for pages that the server draws itself, with the same fallback to Bangla as the site. */
    public static function say(string $id): string
    {
        $original = self::defaults()[$id];
        $own = app(SiteContent::class)->get('messages')['screen'][$id] ?? ['bn' => '', 'en' => ''];

        return app()->getLocale() === 'en' ? ($own['en'] ?: $own['bn'] ?: $original['en']) : ($own['bn'] ?: $original['bn']);
    }

    /**
     * Short messages the server shows, such as "Saved.". Their id is the English text itself.
     *
     * @return array<string, array{bn: string, en: string}>
     */
    private static function notices(): array
    {
        $sms = array_column(config('site.sms'), 'source');
        $notices = [];

        foreach (json_decode(file_get_contents(lang_path('bn.json')), true, flags: JSON_THROW_ON_ERROR) as $source => $bangla) {
            if (! in_array($source, $sms, true)) {
                $notices[$source] = ['bn' => $bangla, 'en' => $source];
            }
        }

        return $notices;
    }
}
