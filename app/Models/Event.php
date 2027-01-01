<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Event extends Model
{
    public const REUNION = 'reunion-2027';

    public const TYPES = ['alumnus', 'spouse', 'child', 'guest'];

    protected $fillable = ['slug', 'title_bn', 'title_en', 'about', 'venue', 'starts_at', 'ends_at', 'registration_opens_at', 'registration_closes_at', 'refund_until', 'seat_limit', 'status'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'registration_opens_at' => 'datetime', 'registration_closes_at' => 'datetime', 'refund_until' => 'date:Y-m-d'];
    }

    public function prices(): HasMany
    {
        return $this->hasMany(EventPrice::class);
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(Registration::class);
    }

    public static function reunion(): self
    {
        return static::where('slug', self::REUNION)->firstOrFail();
    }

    /** @return array{bn: string, en: string} */
    public function title(): array
    {
        return ['bn' => $this->title_bn, 'en' => $this->title_en];
    }

    /** The module that opens or closes this event's pages. */
    public function module(): string
    {
        return $this->slug === self::REUNION ? 'reunion' : 'events';
    }

    public function priceFor(string $type, int $batchYear): ?int
    {
        return $this->prices
            ->where('attendee_type', $type)
            ->where('batch_year_from', '<=', $batchYear)
            ->where('batch_year_to', '>=', $batchYear)
            ->sortByDesc('batch_year_from')
            ->first()?->amount;
    }

    /** Nobody is asked to pay until every kind of ticket has a price for their batch. */
    public function pricesReadyFor(int $batchYear): bool
    {
        return collect(self::TYPES)->every(fn (string $type) => $this->priceFor($type, $batchYear) !== null);
    }

    public function isOpen(): bool
    {
        return $this->status === 'published'
            && ($this->registration_opens_at === null || $this->registration_opens_at->isPast())
            && ($this->registration_closes_at === null || $this->registration_closes_at->isFuture());
    }

    public function seatsTaken(): int
    {
        return Attendee::whereHas('registration', fn ($query) => $query
            ->where('event_id', $this->id)
            ->whereIn('status', Registration::HOLDING))->count();
    }

    public function isOver(): bool
    {
        return $this->status === 'finished'
            || ($this->ends_at ?? $this->starts_at?->copy()->addDay())?->isPast() === true;
    }

    /** A member can ask for the money back until the end of the last day, and never once the reunion has begun. */
    public function refundsOpen(): bool
    {
        $today = now('Asia/Dhaka')->format('Y-m-d');

        // Nobody loses money to an event that is called off.
        return $this->status === 'cancelled' || $this->status === 'published'
            && ($this->refund_until === null || $today <= $this->refund_until->format('Y-m-d'))
            && ($this->starts_at === null || $this->starts_at->isFuture());
    }
}
