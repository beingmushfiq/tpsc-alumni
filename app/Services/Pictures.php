<?php

namespace App\Services;

use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Keeps pictures from members outside the public folder. Each one is drawn again, which drops
 * hidden data such as where it was taken, and anything in the file that is not a picture.
 */
class Pictures
{
    /** The browser shrinks photos first. The limits keep a hostile file from using up the server's memory. */
    public const RULES = 'file|mimes:jpg,jpeg,png,webp|max:6144|dimensions:min_width=100,min_height=100,max_width=2400,max_height=2400';

    public function open(UploadedFile $file, string $field = 'photo'): GdImage
    {
        try {
            $image = imagecreatefromstring($file->get());
        } catch (Throwable) {
            $image = false;
        }

        return $image ?: throw ValidationException::withMessages([$field => __('This photo could not be read. Please choose another one.')]);
    }

    /** @return array{0: int, 1: int} the size when neither side may be longer than the limit */
    public function within(GdImage $image, int $limit): array
    {
        $scale = min(1, $limit / max(imagesx($image), imagesy($image)));

        return [(int) round(imagesx($image) * $scale), (int) round(imagesy($image) * $scale)];
    }

    /** @param array{0: int, 1: int, 2: int, 3: int}|null $part left, top, width and height to keep, or all of it */
    public function write(GdImage $image, string $path, int $width, int $height, ?array $part = null): void
    {
        [$left, $top, $partWidth, $partHeight] = $part ?? [0, 0, imagesx($image), imagesy($image)];
        $canvas = imagecreatetruecolor($width, $height);
        imagefill($canvas, 0, 0, imagecolorallocate($canvas, 255, 255, 255));
        imagecopyresampled($canvas, $image, 0, 0, $left, $top, $width, $height, $partWidth, $partHeight);
        imageinterlace($canvas, true);

        ob_start();
        imagejpeg($canvas, null, 84);
        Storage::disk('local')->put($path, ob_get_clean());
    }

    public function name(string $folder): string
    {
        return "{$folder}/".Str::lower(Str::random(32)).'.jpg';
    }
}
