<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Exposes read-only master catalog data for dashboard and chatbot clients.
 */
class MasterController extends Controller
{
    /**
     * List all products along with their allowed materials and size charts.
     */
    public function products(): AnonymousResourceCollection
    {
        $products = Product::query()
            ->with([
                'materials' => fn ($query) => $query->orderBy('materials.id'),
                'sizeCharts',
            ])
            ->orderBy('id')
            ->get();

        return ProductResource::collection($products);
    }
}
