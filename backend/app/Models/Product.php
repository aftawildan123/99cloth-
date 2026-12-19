<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Master product model (e.g., KAOS, PDH, ID_CARD).
 */
class Product extends Model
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
        'code',
        'name',
        'category',
        'size_mode',
        'variants',
        'description',
        'image_path',
        'is_active',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'variants' => 'array',
        ];
    }

    /**
     * Allowed materials for this product.
     */
    public function materials(): BelongsToMany
    {
        return $this->belongsToMany(Material::class, 'product_materials')->withTimestamps();
    }

    /**
     * Valid size chart entries for this product ordered by display sequence.
     */
    public function sizeCharts(): HasMany
    {
        return $this->hasMany(SizeChart::class)->orderBy('sort_order');
    }

    /**
     * Order items referencing this product.
     */
    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }
}
