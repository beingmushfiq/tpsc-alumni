<?php

namespace App\Site;

use App\Models\Batch;
use GdImage;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * The picture that Facebook and WhatsApp show when somebody shares the link of a batch: the year cut
 * out of the school photo, as on the home page. PHP cannot shape Bangla words, so the digits and the
 * line under them are ready-made pictures in resources/card.
 */
class BatchCard
{
    public const WIDTH = 1200;

    public const HEIGHT = 630;

    private const DIGIT = [275, 490];

    public function __construct(private SiteContent $site) {}

    /** The address changes with the photo and colours, because Facebook keeps the first picture it sees. */
    public function url(int $year): string
    {
        return url("/share/{$year}.jpg?v=".$this->version($year));
    }

    public function picture(int $year): string
    {
        $disk = Storage::disk('local');
        $path = "cards/{$year}-{$this->version($year)}.jpg";

        if (! $disk->exists($path)) {
            $disk->delete(array_filter($disk->files('cards'), fn (string $old) => str_starts_with($old, "cards/{$year}-")));
            $disk->put($path, $this->draw($year));
        }

        return $disk->get($path);
    }

    private function version(int $year): string
    {
        $look = $this->site->get('look');

        return substr(md5(implode('|', ['1', $this->photo($year), $look['logo'], $look['gold']])), 0, 10);
    }

    /** The old photo of that time, chosen as the home page does, or the photo of the whole section. */
    private function photo(int $year): string
    {
        $wall = collect($this->site->get('page:home')['sections'])->first(fn (array $section) => $section['type'] === 'wall' && ! $section['hidden']);
        $old = collect($wall['fields']['items'] ?? [])
            ->map(fn (array $row) => ['year' => self::yearIn($row['title']['bn']), 'image' => $row['image']])
            ->filter(fn (array $row) => $row['year'] > 0 && $row['image'] !== '')
            ->sortBy('year');

        return ($old->last(fn (array $row) => $row['year'] <= $year) ?? $old->first())['image'] ?? $wall['fields']['image'] ?? '';
    }

    public static function bangla(int $year): string
    {
        return str_replace(range(0, 9), ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'], (string) $year);
    }

    private static function yearIn(string $text): int
    {
        $digits = str_replace(['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'], range(0, 9), $text);

        return (int) substr(preg_replace('/\D/', '', $digits), 0, 4);
    }

    private function draw(int $year): string
    {
        $look = $this->site->get('look');
        $card = imagecreatetruecolor(self::WIDTH, self::HEIGHT);
        $black = imagecolorallocate($card, 15, 12, 10);
        imagefill($card, 0, 0, $black);
        [$wide, $high] = self::DIGIT;

        if ($photo = $this->open($this->photo($year))) {
            $scale = max(self::WIDTH / imagesx($photo), $high / imagesy($photo));
            [$width, $height] = [(int) (self::WIDTH / $scale), (int) ($high / $scale)];
            imagecopyresampled($card, $photo, 0, 0, intdiv(imagesx($photo) - $width, 2), intdiv(imagesy($photo) - $height, 2), self::WIDTH, $high, $width, $height);
        }

        $digits = imagecreatefrompng(resource_path('card/digits.png'));
        $left = intdiv(self::WIDTH - 4 * $wide, 2);
        imagefilledrectangle($card, 0, 0, $left - 1, $high, $black);
        imagefilledrectangle($card, self::WIDTH - $left, 0, self::WIDTH, $high, $black);

        foreach (str_split((string) $year) as $place => $digit) {
            imagecopy($card, $digits, $left + $place * $wide, 0, (int) $digit * $wide, 0, $wide, $high);
        }

        imagefilledrectangle($card, 0, $high, self::WIDTH, self::HEIGHT, imagecolorallocate($card, ...array_map(hexdec(...), str_split(substr($look['gold'], 1), 2))));
        $words = imagecreatefrompng(resource_path('card/words.png'));
        imagecopy($card, $words, 60, $high, 0, 0, imagesx($words), imagesy($words));

        if ($logo = $this->open($look['logo'])) {
            $height = 108;
            $width = (int) min(300, imagesx($logo) * $height / imagesy($logo));
            imagecopyresampled($card, $logo, self::WIDTH - 50 - $width, $high + 16, 0, 0, $width, $height, imagesx($logo), imagesy($logo));
        }

        ob_start();
        imagejpeg($card, null, 86);

        return ob_get_clean();
    }

    /** Opens a picture that the CMS stored, or one that came with the site. Nothing is fetched from elsewhere. */
    private function open(string $address): ?GdImage
    {
        $path = str_starts_with($address, '/storage/') ? Storage::disk('public')->path(substr($address, 9)) : public_path(ltrim($address, '/'));

        try {
            return $address !== '' && ! str_contains($address, '..') && is_file($path) ? (imagecreatefromstring(file_get_contents($path)) ?: null) : null;
        } catch (Throwable) {
            return null;
        }
    }

    /** A batch year from an address, or null when there is no such batch. */
    public static function year(mixed $value): ?int
    {
        return filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => Batch::FIRST_YEAR, 'max_range' => Batch::lastYear()]]) ?: null;
    }
}
