<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Master fabric/material model (e.g., COTTON_COMBED, DRILL).
 */
class Material extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'code',
        'name',
    ];

    /**
     * Products that support this material.
     */
    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'product_materials')->withTimestamps();
    }

    /**
     * Order items referencing this material.
     */
    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }
}
