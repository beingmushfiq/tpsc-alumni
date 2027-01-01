<?php

namespace App\Services;

use App\Models\Profile;
use App\Models\User;
use App\Site\Modules;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/** Profile photos, kept as small squares that only approved members may see. */
class MemberPhoto
{
    private const SIZE = 640;

    public function __construct(private Pictures $pictures) {}

    public function save(Profile $profile, UploadedFile $file): void
    {
        $image = $this->pictures->open($file);
        [$width, $height] = [imagesx($image), imagesy($image)];
        $side = min($width, $height);
        $path = $this->pictures->name('photos');
        // In a tall photo the face is usually above the middle.
        $this->pictures->write($image, $path, self::SIZE, self::SIZE, [intdiv($width - $side, 2), intdiv($height - $side, 4), $side, $side]);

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
        $old && Storage::disk('local')->delete($old);
    }
}
