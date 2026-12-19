<?php

namespace App\Http\Resources;

use App\Models\OrderItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Serializes an order line item and its size breakdown.
 */
class OrderItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $sizes = null;

        if ($this->size_mode === OrderItem::SIZE_MODE_CHART && $this->relationLoaded('sizes')) {
            $sizes = $this->sizes->mapWithKeys(
                fn ($size): array => [$size->size_code => $size->quantity]
            );
        }

        return [
            'id' => $this->id,
            'product_code' => $this->product?->code,
            'product_name' => $this->product?->name,
            'material_code' => $this->material?->code,
            'material_name' => $this->material?->name,
            'variant' => $this->variant,
            'color_name' => $this->color_name,
            'quantity' => $this->quantity,
            'size_mode' => $this->size_mode,
            'sizes' => $sizes,
            'custom_spec' => $this->custom_spec,
            'notes' => $this->notes,
            'unit_price_estimate' => $this->unit_price_estimate !== null
                ? (float) $this->unit_price_estimate
                : null,
        ];
    }
}
