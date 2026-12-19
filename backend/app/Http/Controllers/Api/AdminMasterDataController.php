<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Color;
use App\Models\Material;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AdminMasterDataController extends Controller
{
    public function indexMaterials(): JsonResponse
    {
        $materials = Material::query()
            ->with(['products:id,code,name'])
            ->withCount('products')
            ->orderBy('id')
            ->get()
            ->map(fn (Material $m): array => [
                'id' => $m->id,
                'code' => $m->code,
                'name' => $m->name,
                'products_count' => (int) $m->products_count,
                'product_ids' => $m->products->pluck('id')->values(),
                'product_names' => $m->products->pluck('name')->values(),
            ]);

        return response()->json(['data' => $materials]);
    }

    public function storeMaterial(Request $request): JsonResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', 'regex:/^[A-Z0-9_]+$/', 'unique:materials,code'],
            'name' => ['required', 'string', 'max:100'],
            'product_ids' => ['sometimes', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
        ], [
            'code.required' => 'Kode bahan wajib diisi.',
            'code.regex' => 'Kode bahan hanya boleh huruf besar, angka, dan garis bawah.',
            'code.unique' => 'Kode bahan sudah digunakan.',
            'name.required' => 'Nama bahan wajib diisi.',
        ]);

        $material = DB::transaction(function () use ($validated): Material {
            $m = Material::create([
                'code' => $validated['code'],
                'name' => trim($validated['name']),
            ]);

            if (array_key_exists('product_ids', $validated)) {
                $m->products()->sync($validated['product_ids']);
            }

            return $m->load('products:id,code,name');
        });

        return response()->json([
            'data' => [
                'id' => $material->id,
                'code' => $material->code,
                'name' => $material->name,
                'products_count' => $material->products->count(),
                'product_ids' => $material->products->pluck('id')->values(),
            ],
        ], 201);
    }

    public function updateMaterial(Request $request, Material $material): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'product_ids' => ['sometimes', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
        ], [
            'name.required' => 'Nama bahan wajib diisi.',
        ]);

        $updated = DB::transaction(function () use ($material, $validated): Material {
            $material->update([
                'name' => trim($validated['name']),
            ]);

            if (array_key_exists('product_ids', $validated)) {
                $material->products()->sync($validated['product_ids']);
            }

            return $material->load('products:id,code,name');
        });

        return response()->json([
            'data' => [
                'id' => $updated->id,
                'code' => $updated->code,
                'name' => $updated->name,
                'products_count' => $updated->products->count(),
                'product_ids' => $updated->products->pluck('id')->values(),
            ],
        ]);
    }

    public function destroyMaterial(Material $material): JsonResponse
    {
        if (OrderItem::query()->where('material_id', $material->id)->exists()) {
            return response()->json([
                'message' => 'Bahan sudah dipakai di pesanan, tidak bisa dihapus.',
            ], 409);
        }

        $material->delete();

        return response()->json(['message' => 'Bahan berhasil dihapus.']);
    }

    public function indexColors(): JsonResponse
    {
        $counts = OrderItem::query()
            ->whereNotNull('color_name')
            ->selectRaw('color_name, COUNT(DISTINCT order_id) as orders_count')
            ->groupBy('color_name')
            ->pluck('orders_count', 'color_name');

        $colors = Color::query()
            ->orderBy('name')
            ->get()
            ->map(fn (Color $c): array => [
                'id' => $c->id,
                'name' => $c->name,
                'orders_count' => (int) ($counts[$c->name] ?? 0),
            ]);

        return response()->json(['data' => $colors]);
    }

    public function storeColor(Request $request): JsonResponse
    {
        $request->merge([
            'name' => trim((string) $request->input('name', '')),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:colors,name'],
        ], [
            'name.required' => 'Nama warna wajib diisi.',
            'name.unique' => 'Nama warna sudah ada.',
        ]);

        $color = Color::create(['name' => $validated['name']]);

        return response()->json([
            'data' => [
                'id' => $color->id,
                'name' => $color->name,
                'orders_count' => 0,
            ],
        ], 201);
    }

    public function updateColor(Request $request, Color $color): JsonResponse
    {
        $request->merge([
            'name' => trim((string) $request->input('name', '')),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('colors', 'name')->ignore($color->id)],
        ], [
            'name.required' => 'Nama warna wajib diisi.',
            'name.unique' => 'Nama warna sudah ada.',
        ]);

        $color->update(['name' => $validated['name']]);

        return response()->json([
            'data' => [
                'id' => $color->id,
                'name' => $color->name,
            ],
        ]);
    }

    public function destroyColor(Color $color): JsonResponse
    {
        if (OrderItem::query()->where('color_name', $color->name)->exists()) {
            return response()->json([
                'message' => 'Warna sudah dipakai di pesanan, tidak bisa dihapus.',
            ], 409);
        }

        $color->delete();

        return response()->json(['message' => 'Warna berhasil dihapus.']);
    }

    public function syncProductSizes(Request $request, Product $product): ProductResource
    {
        $validated = $request->validate([
            'sizes' => ['required', 'array'],
            'sizes.*.size_code' => ['required', 'string', 'max:16'],
            'sizes.*.width_cm' => ['nullable', 'numeric', 'min:0'],
            'sizes.*.length_cm' => ['nullable', 'numeric', 'min:0'],
            'sizes.*.sort_order' => ['nullable', 'integer', 'min:1'],
        ], [
            'sizes.*.size_code.required' => 'Kode ukuran wajib diisi.',
        ]);

        $updated = DB::transaction(function () use ($product, $validated): Product {
            $product->sizeCharts()->delete();

            foreach (array_values($validated['sizes']) as $idx => $row) {
                $product->sizeCharts()->create([
                    'size_code' => strtoupper(trim((string) $row['size_code'])),
                    'width_cm' => $row['width_cm'] !== null && $row['width_cm'] !== '' ? (float) $row['width_cm'] : null,
                    'length_cm' => $row['length_cm'] !== null && $row['length_cm'] !== '' ? (float) $row['length_cm'] : null,
                    'sort_order' => isset($row['sort_order']) ? (int) $row['sort_order'] : ($idx + 1),
                ]);
            }

            return $product->load(['materials', 'sizeCharts']);
        });

        return new ProductResource($updated);
    }
}
