<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Master color reference model.
 */
class Color extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'name',
    ];
}
