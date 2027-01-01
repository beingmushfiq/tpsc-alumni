<?php

namespace App\Site;

use App\Models\Batch;
use Illuminate\Validation\ValidationException;

/**
 * Checks and cleans what the CMS sends. Only known fields are kept, so a broken or hostile request
 * cannot store anything the site does not know how to show.
 */
class SiteRules
{
    public const QUESTION_KINDS = ['text', 'one', 'many', 'yesno', 'date'];

    /** Questions the platform itself uses. They can be renamed, hidden or required, but keep their kind. */
    public const BUILT_IN = ['study_group' => 'one', 'profession' => 'text', 'city' => 'text'];

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public static function clean(string $key, array $input): array
    {
        return match (true) {
            str_starts_with($key, 'page:') => self::page($input),
            $key === 'site' => self::site($input),
            $key === 'look' => self::look($input),
            $key === 'form' => self::form($input),
            $key === 'messages' => self::messages($input),
            $key === 'modules' => self::modules($input),
            default => self::fail(__('This cannot be saved.')),
        };
    }

    public static function slugIsFree(string $slug): bool
    {
        return preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $slug) === 1
            && strlen($slug) <= 60
            && ! in_array($slug, config('site.reserved'), true);
    }

    private static function page(array $input): array
    {
        $title = self::words($input['title'] ?? null, 120);
        $title['bn'] !== '' || self::fail(__('Give the page a Bangla name.'));
        $sections = array_values(is_array($input['sections'] ?? null) ? $input['sections'] : []);
        count($sections) <= 40 || self::fail(__('This page has too many sections.'));
        $seen = [];

        return [
            'title' => $title,
            'menu' => (bool) ($input['menu'] ?? false),
            'sections' => array_map(function (mixed $section) use (&$seen) {
                $type = is_array($section) ? ($section['type'] ?? null) : null;
                $fields = is_string($type) ? config("site.sections.{$type}.fields") : null;
                $id = is_array($section) ? ($section['id'] ?? null) : null;

                if (! $fields || ! is_string($id) || ! preg_match('/^[A-Za-z0-9_-]{1,40}$/', $id) || isset($seen[$id])) {
                    self::fail(__('This cannot be saved.'));
                }

                $seen[$id] = true;

                return ['id' => $id, 'type' => $type, 'hidden' => (bool) ($section['hidden'] ?? false), 'fields' => self::fields($fields, $section['fields'] ?? [])];
            }, $sections),
        ];
    }

    /**
     * @param  array<string, array<string, mixed>>  $definitions
     * @return array<string, mixed>
     */
    private static function fields(array $definitions, mixed $input): array
    {
        $input = is_array($input) ? $input : [];
        $clean = [];

        foreach ($definitions as $name => $definition) {
            $value = $input[$name] ?? null;
            $clean[$name] = match ($definition['kind']) {
                'text' => self::words($value, 300),
                'long' => self::words($value, 6000),
                'image' => self::image($value),
                'link' => self::link($value),
                'choice' => array_key_exists(is_string($value) ? $value : '', $definition['options']) ? $value : array_key_first($definition['options']),
                'list' => array_map(fn (mixed $row) => self::fields($definition['fields'], $row), array_slice(array_values(is_array($value) ? $value : []), 0, 200)),
            };
        }

        return $clean;
    }

    private static function site(array $input): array
    {
        $name = self::words($input['name'] ?? null, 80);
        $name['bn'] !== '' || self::fail(__('Give the site a Bangla name.'));
        $email = self::line($input['email'] ?? '', 190);
        $email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) || self::fail(__('Enter a correct email address.'));

        return [
            'name' => $name,
            'association' => self::words($input['association'] ?? null, 200),
            'address' => self::words($input['address'] ?? null, 300),
            'phone' => preg_replace('/[^0-9০-৯+ \-]/u', '', self::line($input['phone'] ?? '', 60)),
            'email' => $email,
            'facebook' => self::link($input['facebook'] ?? ''),
        ];
    }

    private static function look(array $input): array
    {
        $clean = ['logo' => self::image($input['logo'] ?? '') ?: '/images/logo.png'];

        foreach (['main', 'gold', 'black'] as $colour) {
            $value = $input[$colour] ?? '';
            is_string($value) && preg_match('/^#[0-9a-f]{6}$/i', $value) || self::fail(__('Choose a colour from the box.'));
            $clean[$colour] = strtolower($value);
        }

        $font = $input['font'] ?? '';
        is_string($font) && array_key_exists($font, config('site.fonts')) || self::fail(__('Choose a font from the list.'));

        return [...$clean, 'font' => $font];
    }

    private static function form(array $input): array
    {
        $questions = array_values(is_array($input['questions'] ?? null) ? $input['questions'] : []);
        count($questions) <= 40 || self::fail(__('There are too many questions.'));
        $clean = [];

        foreach ($questions as $question) {
            $id = is_array($question) ? ($question['id'] ?? null) : null;
            is_string($id) && preg_match('/^[a-z0-9_]{1,40}$/', $id) && ! isset($clean[$id]) || self::fail(__('This cannot be saved.'));
            $kind = self::BUILT_IN[$id] ?? $question['kind'] ?? null;
            in_array($kind, self::QUESTION_KINDS, true) || self::fail(__('This cannot be saved.'));
            $name = self::words($question['name'] ?? null, 200);
            $name['bn'] !== '' || self::fail(__('Write every question in Bangla.'));
            $options = [];

            if (in_array($kind, ['one', 'many'], true) && ! isset(self::BUILT_IN[$id])) {
                foreach (array_slice(array_values(is_array($question['options'] ?? null) ? $question['options'] : []), 0, 60) as $option) {
                    $optionId = is_array($option) ? ($option['id'] ?? null) : null;
                    $label = self::words($option['name'] ?? null, 120);

                    if (is_string($optionId) && preg_match('/^[a-z0-9_]{1,40}$/', $optionId) && $label['bn'] !== '') {
                        $options[$optionId] = ['id' => $optionId, 'name' => $label];
                    }
                }

                count($options) >= 2 || self::fail(__('Give “:question” at least two choices.', ['question' => $name['bn']]));
            }

            $clean[$id] = [
                'id' => $id, 'kind' => $kind, 'name' => $name, 'options' => array_values($options),
                'required' => (bool) ($question['required'] ?? false), 'hidden' => (bool) ($question['hidden'] ?? false),
            ];
        }

        foreach (array_keys(self::BUILT_IN) as $id) {
            isset($clean[$id]) || self::fail(__('Hide this question instead of removing it.'));
        }

        return ['questions' => array_values($clean)];
    }

    private static function messages(array $input): array
    {
        $sms = [];

        foreach (config('site.sms') as $id => $message) {
            $words = self::words($input['sms'][$id] ?? null, 600);

            foreach (['bn', 'en'] as $locale) {
                foreach ($message['needs'] as $token) {
                    $signs = config("site.tokens.{$token}");
                    $words[$locale] === '' || str_contains($words[$locale], $signs['bn']) || str_contains($words[$locale], $signs['en'])
                        || self::fail(__('“:message” must keep :sign.', ['message' => $message['name']['bn'], 'sign' => $signs['bn']]));
                }
            }

            if ($words['bn'] !== '' || $words['en'] !== '') {
                $sms[$id] = $words;
            }
        }

        $known = ScreenText::defaults();
        $screen = [];

        foreach (is_array($input['screen'] ?? null) ? $input['screen'] : [] as $id => $value) {
            $words = self::words($value, 1000);

            if (isset($known[$id]) && ($words['bn'] !== '' || $words['en'] !== '')) {
                $screen[$id] = $words;
            }
        }

        return [
            'sms' => $sms,
            'screen' => $screen,
            'ticket' => ['top' => self::words($input['ticket']['top'] ?? null, 80), 'bottom' => self::words($input['ticket']['bottom'] ?? null, 160)],
        ];
    }

    private static function modules(array $input): array
    {
        $clean = [];

        foreach (config('site.modules') as $id => $module) {
            if (! $module['ready']) {
                continue;
            }

            if (! isset($input[$id])) {
                // An older version may come from before this module was built.
                $clean[$id] = ['on' => false, 'who' => 'admins', 'year' => null];

                continue;
            }

            $allowed = $module['widest'] === 'everyone' ? ['everyone', 'members', 'batch', 'admins'] : ['members', 'batch', 'admins'];
            $who = $input[$id]['who'] ?? null;
            in_array($who, $allowed, true) || self::fail(__('Choose who can see each module.'));
            $year = filter_var($input[$id]['year'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => Batch::FIRST_YEAR, 'max_range' => Batch::lastYear()]]);
            $who !== 'batch' || $year || self::fail(__('Choose the batch that can see it.'));
            $clean[$id] = ['on' => (bool) ($input[$id]['on'] ?? false), 'who' => $who, 'year' => $who === 'batch' ? $year : null];
        }

        return $clean;
    }

    /** @return array{bn: string, en: string} */
    private static function words(mixed $value, int $limit): array
    {
        $side = function (string $locale) use ($value, $limit) {
            $text = is_array($value) && is_string($value[$locale] ?? null) ? trim(str_replace("\r\n", "\n", $value[$locale])) : '';
            mb_strlen($text) <= $limit || self::fail(__('One of the texts is too long.'));

            return $text;
        };

        return ['bn' => $side('bn'), 'en' => $side('en')];
    }

    private static function line(mixed $value, int $limit): string
    {
        return is_string($value) ? mb_substr(trim($value), 0, $limit) : '';
    }

    /** Only pictures that came with the site or were uploaded to it. */
    private static function image(mixed $value): string
    {
        return is_string($value) && preg_match('#^/(images|storage/site)/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$#', $value) ? $value : '';
    }

    private static function link(mixed $value): string
    {
        $value = self::line($value, 500);

        if ($value === '' || preg_match('#^/(?![/\\\\])[^\s\\\\]*$#', $value) || preg_match('#^(https?://|tel:|mailto:)[^\s]+$#i', $value)) {
            return $value;
        }

        self::fail(__('A link starts with / for this site, or with https://.'));
    }

    private static function fail(string $message): never
    {
        throw ValidationException::withMessages(['content' => $message]);
    }
}
