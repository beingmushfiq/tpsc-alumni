<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** What kind of job a member wants to hear about. */
class JobAlert extends Model
{
    protected $primaryKey = 'user_id';

    public $incrementing = false;

    protected $fillable = ['user_id', 'field', 'city', 'seen_at'];

    protected function casts(): array
    {
        return ['seen_at' => 'datetime'];
    }

    public function newJobs(): Builder
    {
        return JobPost::open()
            ->where('created_at', '>', $this->seen_at)
            ->where('user_id', '!=', $this->user_id)
            ->when($this->field, fn ($query, $field) => $query->where('field', $field))
            ->when($this->city, fn ($query, $city) => $query->where('city', $city));
    }
}
