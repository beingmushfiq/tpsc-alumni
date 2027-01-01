<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = ['user_id', 'registration_id', 'donation_id', 'membership_id', 'enrolment_id', 'method', 'transaction_id', 'sender_phone', 'amount', 'status', 'reason', 'reviewed_by', 'reviewed_at', 'refund_reference', 'refunded_by', 'refunded_at'];

    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime', 'refunded_at' => 'datetime'];
    }

    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }

    public function donation(): BelongsTo
    {
        return $this->belongsTo(Donation::class);
    }

    public function membership(): BelongsTo
    {
        return $this->belongsTo(Membership::class);
    }

    public function enrolment(): BelongsTo
    {
        return $this->belongsTo(ClubEnrolment::class);
    }

    /** What the money is for, in words. @return array{bn: string, en: string} */
    public function purpose(): array
    {
        return match (true) {
            $this->registration !== null => ['bn' => $this->registration->event->title_bn, 'en' => $this->registration->event->title_en],
            $this->donation !== null => $this->donation->fund->name(),
            $this->enrolment !== null => ['bn' => $this->enrolment->course->title, 'en' => $this->enrolment->course->title],
            default => ['bn' => $this->membership->plan === 'annual' ? 'বার্ষিক সদস্য ফি' : 'আজীবন সদস্য ফি', 'en' => $this->membership->plan === 'annual' ? 'Annual membership' : 'Lifetime membership'],
        };
    }

    public function payer(): string
    {
        return $this->donation?->donor_name ?? $this->user?->profile?->displayName() ?? '—';
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }
}
