<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteDocument extends Model
{
    protected $primaryKey = 'doc_key';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = ['doc_key', 'draft', 'published', 'revision', 'updated_by'];

    protected function casts(): array
    {
        return ['draft' => 'array', 'published' => 'array', 'revision' => 'integer'];
    }
}
