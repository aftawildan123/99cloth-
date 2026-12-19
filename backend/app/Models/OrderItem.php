<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Line item inside a customer order.
 */
class OrderItem extends Model
{
    public const SIZE_MODE_CHART = 'chart';

    public const SIZE_MODE_CUSTOM = 'custom';

    public const SIZE_MODE_NONE = 'none';

    /** @var list<string> */
    public const SIZE_MODES = [
        self::SIZE_MODE_CHART,
        self::SIZE_MODE_CUSTOM,
        self::SIZE_MODE_NONE,
    ];

    /** @var list<string> */
    protected $fillable = [
        'order_id',
        'product_id',
        'material_id',
        'variant',
        'color_name',
        'quantity',
        'size_mode',
        'custom_spec',
        'notes',
        'unit_price_estimate',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'custom_spec' => 'array',
            'unit_price_estimate' => 'decimal:2',
        ];
    }

    /**
     * Parent order.
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * Product ordered in this item.
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * Material selected for this item (nullable for LANYARD/ID_CARD).
     */
    public function material(): BelongsTo
    {
        return $this->belongsTo(Material::class);
    }

    /**
     * Size breakdown when size_mode is chart.
     */
    public function sizes(): HasMany
    {
        return $this->hasMany(OrderItemSize::class);
    }
}
