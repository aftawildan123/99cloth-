<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Customer inquiry submitted from the public contact form.
 */
class ContactMessage extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'name',
        'contact',
        'message',
        'is_read',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_read' => 'boolean',
        ];
    }
}
