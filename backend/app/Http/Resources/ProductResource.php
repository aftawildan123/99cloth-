<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Serializes a master product along with its allowed materials and size charts.
 */
class ProductResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'category' => $this->category,
            'size_mode' => $this->size_mode,
            'variants' => $this->variants ?? [],
            'description' => $this->description,
            'image_path' => $this->image_path
                ? (str_starts_with($this->image_path, '/') || str_starts_with($this->image_path, 'http')
                    ? $this->image_path
                    : '/storage/'.$this->image_path)
                : null,
            'is_active' => (bool) $this->is_active,
            'materials' => $this->whenLoaded('materials', function () {
                return $this->materials->map(fn ($material): array => [
                    'id' => $material->id,
                    'code' => $material->code,
                    'name' => $material->name,
                ])->values();
            }),
            'sizes' => $this->whenLoaded('sizeCharts', function () {
                return $this->sizeCharts->pluck('size_code')->values();
            }),
            'size_charts' => $this->whenLoaded('sizeCharts', function () {
                return $this->sizeCharts->map(fn ($chart): array => [
                    'size_code' => $chart->size_code,
                    'sort_order' => $chart->sort_order,
                    'width_cm' => $chart->width_cm,
                    'length_cm' => $chart->length_cm,
                ])->values();
            }),
        ];
    }
}
