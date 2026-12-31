<?php

namespace App\Services;

use App\Models\Profile;
use App\Models\User;
use App\Site\Modules;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/** Profile photos. They stay outside the public folder, because only approved members may see them. */
class MemberPhoto
{
    private const SIZE = 640;

    /** Draws the photo again as a small square, which also drops hidden data such as where it was taken. */
    public function save(Profile $profile, UploadedFile $file): void
    {
        try {
            $source = imagecreatefromstring($file->get());
        } catch (Throwable) {
            $source = false;
        }

        $source ?: throw ValidationException::withMessages(['photo' => __('This photo could not be read. Please choose another one.')]);

        [$width, $height] = [imagesx($source), imagesy($source)];
        $side = min($width, $height);
        $square = imagecreatetruecolor(self::SIZE, self::SIZE);
        imagefill($square, 0, 0, imagecolorallocate($square, 255, 255, 255));
        // In a tall photo the face is usually above the middle.
        imagecopyresampled($square, $source, 0, 0, intdiv($width - $side, 2), intdiv($height - $side, 4), self::SIZE, self::SIZE, $side, $side);

        ob_start();
        imagejpeg($square, null, 84);
        $path = 'photos/'.Str::lower(Str::random(32)).'.jpg';
        $this->disk()->put($path, ob_get_clean());

        $this->change($profile, $path);
    }

    public function remove(Profile $profile): void
    {
        $this->change($profile, null);
    }

    public function maySee(User $viewer, Profile $profile): bool
    {
        $batches = $viewer->approvableBatchIds();

        return $viewer->id === $profile->user_id
            || $batches === null
            || in_array($profile->batch_id, $batches, true)
            || ($viewer->isApproved() && $profile->approval === 'approved' && app(Modules::class)->allows('members', $viewer));
    }

    private function change(Profile $profile, ?string $path): void
    {
        $old = $profile->photo_path;
        $profile->forceFill(['photo_path' => $path])->save();
        $old && $this->disk()->delete($old);
    }

    private function disk()
    {
        return Storage::disk('local');
    }
}
