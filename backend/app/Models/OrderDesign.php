<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Customer-uploaded reference design image attached to a web order.
 */
class OrderDesign extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'order_id',
        'path',
        'original_name',
        'mime',
        'size',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'size' => 'integer',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
