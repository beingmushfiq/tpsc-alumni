<?php

namespace App\Site;

use Illuminate\Translation\Translator;

/** Uses a super admin's wording for SMS texts and notices when there is one. */
class SiteTranslator extends Translator
{
    public function get($key, array $replace = [], $locale = null, $fallback = true)
    {
        $own = $this->ownWords((string) $key, $locale ?: $this->locale);

        return $own === null ? parent::get($key, $replace, $locale, $fallback) : $this->makeReplacements($own, $replace);
    }

    private function ownWords(string $key, string $locale): ?string
    {
        // Laravel's own keys look like "validation.required"; ours are sentences.
        if (! str_contains($key, ' ') && ! str_ends_with($key, '.')) {
            return null;
        }

        $messages = app(SiteContent::class)->get('messages');
        $id = collect(config('site.sms'))->search(fn (array $sms) => $sms['source'] === $key);
        $words = $id === false ? ($messages['screen'][$key] ?? null) : ($messages['sms'][$id] ?? null);

        // Without English wording, the Bangla text is used on both.
        $text = $words ? ($words[$locale] ?: $words['bn']) : '';

        if ($text === '') {
            return null;
        }

        foreach (config('site.tokens') as $token => $signs) {
            $text = str_replace([$signs['bn'], $signs['en']], ":{$token}", $text);
        }

        return $text;
    }
}
