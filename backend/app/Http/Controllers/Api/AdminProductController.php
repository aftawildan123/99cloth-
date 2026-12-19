<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Material;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\SizeChart;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Admin CRUD controller for managing catalog products, materials, and size charts.
 */
class AdminProductController extends Controller
{
    /**
     * List all products (active and inactive) for the admin dashboard.
     */
    public function index(): AnonymousResourceCollection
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

    /**
     * Create a new catalog product.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', 'unique:products,code'],
            'name' => ['required', 'string', 'max:150'],
            'category' => ['required', 'string', 'max:100'],
            'size_mode' => ['required', 'string', Rule::in(OrderItem::SIZE_MODES)],
            'variants' => ['nullable', 'array'],
            'variants.*' => ['string', 'max:100'],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'material_codes' => ['sometimes', 'array'],
            'material_codes.*' => ['string', 'exists:materials,code'],
            'size_charts' => ['sometimes', 'array'],
            'size_charts.*.size_code' => ['required', 'string', 'max:20'],
            'size_charts.*.width_cm' => ['nullable', 'integer', 'min:1'],
            'size_charts.*.length_cm' => ['nullable', 'integer', 'min:1'],
        ], [
            'code.required' => 'Kode produk wajib diisi.',
            'code.unique' => 'Kode produk sudah digunakan.',
            'name.required' => 'Nama produk wajib diisi.',
            'category.required' => 'Kategori produk wajib diisi.',
            'size_mode.required' => 'Mode ukuran wajib diisi.',
            'size_mode.in' => 'Mode ukuran harus chart, custom, atau none.',
            'image.image' => 'File harus berupa gambar.',
            'image.max' => 'Ukuran gambar maksimal 5MB.',
        ]);

        $product = DB::transaction(function () use ($request, $validated): Product {
            $imagePath = $request->hasFile('image')
                ? $request->file('image')->store('products', 'public')
                : null;

            $product = Product::create([
                'code' => strtoupper(trim($validated['code'])),
                'name' => $validated['name'],
                'category' => $validated['category'],
                'size_mode' => $validated['size_mode'],
                'variants' => $this->normalizeVariants($validated['variants'] ?? null),
                'description' => $validated['description'] ?? null,
                'image_path' => $imagePath,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            $this->syncRelations($product, $validated);

            return $product->load(['materials', 'sizeCharts']);
        });

        return (new ProductResource($product))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Update an existing catalog product.
     */
    public function update(Request $request, Product $product): ProductResource
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'category' => ['sometimes', 'required', 'string', 'max:100'],
            'size_mode' => ['sometimes', 'required', 'string', Rule::in(OrderItem::SIZE_MODES)],
            'variants' => ['nullable', 'array'],
            'variants.*' => ['string', 'max:100'],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'material_codes' => ['sometimes', 'array'],
            'material_codes.*' => ['string', 'exists:materials,code'],
            'size_charts' => ['sometimes', 'array'],
            'size_charts.*.size_code' => ['required', 'string', 'max:20'],
            'size_charts.*.width_cm' => ['nullable', 'integer', 'min:1'],
            'size_charts.*.length_cm' => ['nullable', 'integer', 'min:1'],
        ]);

        $updated = DB::transaction(function () use ($request, $product, $validated): Product {
            if ($request->hasFile('image')) {
                if ($product->image_path) {
                    Storage::disk('public')->delete($product->image_path);
                }
                $validated['image_path'] = $request->file('image')->store('products', 'public');
            }

            $payload = collect($validated)->only([
                'name',
                'category',
                'size_mode',
                'description',
                'image_path',
                'is_active',
            ])->all();

            if (array_key_exists('variants', $validated)) {
                $payload['variants'] = $this->normalizeVariants($validated['variants']);
            }

            $product->update($payload);

            $this->syncRelations($product, $validated);

            return $product->load(['materials', 'sizeCharts']);
        });

        return new ProductResource($updated);
    }

    /**
     * Toggle product active status.
     */
    public function toggle(Product $product): ProductResource
    {
        $product->update([
            'is_active' => ! $product->is_active,
        ]);

        return new ProductResource($product->load(['materials', 'sizeCharts']));
    }

    /**
     * @param  list<string>|null  $variants
     * @return list<string>|null
     */
    private function normalizeVariants(?array $variants): ?array
    {
        if ($variants === null) {
            return null;
        }

        $clean = array_values(array_unique(array_filter(
            array_map(fn ($v) => trim((string) $v), $variants),
            fn (string $v) => $v !== ''
        )));

        return $clean === [] ? null : $clean;
    }

    /**
     * Sync optional materials and size_charts arrays.
     *
     * @param  array<string, mixed>  $validated
     */
    private function syncRelations(Product $product, array $validated): void
    {
        if (array_key_exists('material_codes', $validated)) {
            $materialIds = Material::query()
                ->whereIn('code', $validated['material_codes'])
                ->pluck('id')
                ->all();
            $product->materials()->sync($materialIds);
        }

        if (array_key_exists('size_charts', $validated)) {
            $product->sizeCharts()->delete();
            foreach (array_values($validated['size_charts']) as $index => $row) {
                SizeChart::create([
                    'product_id' => $product->id,
                    'size_code' => strtoupper(trim($row['size_code'])),
                    'sort_order' => $index + 1,
                    'width_cm' => $row['width_cm'] ?? null,
                    'length_cm' => $row['length_cm'] ?? null,
                ]);
            }
        }
    }
}
