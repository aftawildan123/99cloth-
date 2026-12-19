<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Production progress or finished product photo uploaded by admin for customer visibility.
 */
class OrderProductionPhoto extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'order_id',
        'path',
        'original_name',
        'mime',
        'size',
        'caption',
        'stage',
        'uploaded_by',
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

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
