<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Allowed size entry and dimensions for a specific product.
 */
class SizeChart extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'product_id',
        'size_code',
        'sort_order',
        'width_cm',
        'length_cm',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'width_cm' => 'float',
            'length_cm' => 'float',
        ];
    }

    /**
     * Product that owns this size chart entry.
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
