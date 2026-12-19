<?php

namespace App\Http\Requests\Concerns;

use App\Models\OrderItem;
use App\Models\Product;
use App\Services\OrderService;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Shared normalization and business-rule validation for order items.
 */
trait ValidatesOrderItems
{
    /**
     * Normalize product/material codes and size aliases before validation runs.
     */
    protected function prepareForValidation(): void
    {
        $items = $this->input('items');

        if (! is_array($items)) {
            return;
        }

        $orderService = app(OrderService::class);
        $normalizedItems = [];

        foreach ($items as $index => $item) {
            if (! is_array($item)) {
                $normalizedItems[$index] = $item;
                continue;
            }

            if (isset($item['product_code']) && is_string($item['product_code'])) {
                $item['product_code'] = strtoupper(trim($item['product_code']));
            }

            if (isset($item['material_code']) && is_string($item['material_code'])) {
                $trimmedMaterial = trim($item['material_code']);
                $item['material_code'] = $trimmedMaterial === '' ? null : strtoupper($trimmedMaterial);
            }

            if (array_key_exists('sizes', $item) && is_array($item['sizes'])) {
                $item['sizes'] = $orderService->normalizeSizes($item['sizes']);
            }

            $normalizedItems[$index] = $item;
        }

        $this->merge(['items' => $normalizedItems]);
    }

    /**
     * Base validation rules shared by order item payloads.
     *
     * @return array<string, mixed>
     */
    protected function orderItemRules(bool $allowPrice = true): array
    {
        return [
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_code' => ['required', 'string', 'exists:products,code'],
            'items.*.material_code' => ['nullable', 'string', 'exists:materials,code'],
            'items.*.variant' => ['nullable', 'string', 'max:100'],
            'items.*.color_name' => ['nullable', 'string', 'max:100'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.size_mode' => ['required', 'string', Rule::in(OrderItem::SIZE_MODES)],
            'items.*.sizes' => ['nullable', 'array'],
            'items.*.sizes.*' => ['integer', 'min:0'],
            'items.*.custom_spec' => ['nullable', 'array'],
            'items.*.notes' => ['nullable', 'string'],
            'items.*.unit_price_estimate' => $allowPrice
                ? ['nullable', 'numeric', 'min:0']
                : ['nullable'],
        ];
    }

    /**
     * Indonesian validation messages for order & item fields.
     *
     * @return array<string, string>
     */
    protected function orderValidationMessages(): array
    {
        return [
            'customer_name.required' => 'Nama pelanggan wajib diisi.',
            'customer_name.max' => 'Nama pelanggan maksimal 150 karakter.',
            'customer_contact.max' => 'Kontak pelanggan maksimal 100 karakter.',
            'pic_name.max' => 'Nama PIC maksimal 100 karakter.',
            'order_date.required' => 'Tanggal pesanan wajib diisi.',
            'order_date.date_format' => 'Format tanggal pesanan harus Ymd (contoh: 20261220).',
            'deadline.required' => 'Tanggal deadline wajib diisi.',
            'deadline.date_format' => 'Format tanggal deadline harus Ymd (contoh: 20261220).',
            'deadline.after_or_equal' => 'Deadline tidak boleh sebelum tanggal pesanan.',
            'pickup_time.date_format' => 'Format jam ambil harus HH:MM (contoh: 14:30).',
            'completion_date.date_format' => 'Format tanggal selesai harus Ymd (contoh: 20261220).',
            'down_payment.numeric' => 'Nominal DP harus berupa angka.',
            'down_payment.min' => 'Nominal DP tidak boleh negatif.',
            'total_payment.numeric' => 'Total pembayaran harus berupa angka.',
            'total_payment.min' => 'Total pembayaran tidak boleh negatif.',
            'status.in' => 'Status pesanan tidak valid.',
            'items.required' => 'Pesanan minimal harus memiliki 1 item.',
            'items.array' => 'Daftar item harus berupa array.',
            'items.min' => 'Pesanan minimal harus memiliki 1 item.',
            'items.*.product_code.required' => 'Kode produk pada item wajib diisi.',
            'items.*.product_code.exists' => 'Kode produk pada item tidak ditemukan.',
            'items.*.material_code.exists' => 'Kode bahan pada item tidak ditemukan.',
            'items.*.variant.max' => 'Varian item maksimal 100 karakter.',
            'items.*.color_name.max' => 'Nama warna maksimal 100 karakter.',
            'items.*.quantity.required' => 'Jumlah (quantity) item wajib diisi.',
            'items.*.quantity.integer' => 'Jumlah (quantity) item harus berupa angka bulat.',
            'items.*.quantity.min' => 'Jumlah (quantity) item minimal 1.',
            'items.*.size_mode.required' => 'Mode ukuran (size_mode) wajib diisi.',
            'items.*.size_mode.in' => 'Mode ukuran harus bernilai chart, custom, atau none.',
            'items.*.sizes.array' => 'Rincian ukuran (sizes) harus berupa objek/array.',
            'items.*.sizes.*.integer' => 'Jumlah per ukuran harus berupa angka bulat.',
            'items.*.sizes.*.min' => 'Jumlah per ukuran tidak boleh negatif.',
            'items.*.custom_spec.array' => 'Spesifikasi custom (custom_spec) harus berupa objek.',
            'items.*.unit_price_estimate.numeric' => 'Estimasi harga satuan harus berupa angka.',
            'items.*.unit_price_estimate.min' => 'Estimasi harga satuan tidak boleh negatif.',
        ];
    }

    /**
     * Enforce product-material compatibility, chart size rules, and custom_spec rules.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $items = $this->input('items');

            if (! is_array($items) || $items === []) {
                return;
            }

            $productCodes = array_values(array_unique(array_filter(
                array_column($items, 'product_code'),
                fn (mixed $code): bool => is_string($code) && $code !== ''
            )));

            $products = Product::query()
                ->with(['materials:id,code', 'sizeCharts:id,product_id,size_code'])
                ->whereIn('code', $productCodes)
                ->get()
                ->keyBy('code');

            foreach ($items as $index => $item) {
                if (! is_array($item)) {
                    continue;
                }

                $productCode = $item['product_code'] ?? null;
                if (! is_string($productCode) || ! $products->has($productCode)) {
                    continue;
                }

                /** @var Product $product */
                $product = $products->get($productCode);

                $this->validateItemMaterial($validator, $index, $product, $item);
                $this->validateItemVariant($validator, $index, $product, $item);
                $this->validateItemSizing($validator, $index, $product, $item);
            }
        });
    }

    /**
     * Validate variant against product's allowed variants when configured.
     *
     * @param  array<string, mixed>  $item
     */
    private function validateItemVariant(Validator $validator, int|string $index, Product $product, array $item): void
    {
        $allowedVariants = is_array($product->variants) ? array_values(array_filter($product->variants, fn ($v) => is_string($v) && trim($v) !== '')) : [];
        if ($allowedVariants === []) {
            return;
        }

        $variant = isset($item['variant']) && is_string($item['variant']) ? trim($item['variant']) : '';
        if ($variant !== '' && ! in_array($variant, $allowedVariants, true)) {
            $validator->errors()->add(
                "items.{$index}.variant",
                "Varian '{$variant}' tidak tersedia untuk produk {$product->name}."
            );
        }
    }

    /**
     * Validate material requirement and product compatibility.
     *
     * @param  array<string, mixed>  $item
     */
    private function validateItemMaterial(Validator $validator, int|string $index, Product $product, array $item): void
    {
        $materialCode = $item['material_code'] ?? null;
        $allowsNullMaterial = $product->materials->isEmpty();

        if ($materialCode === null || $materialCode === '') {
            if (! $allowsNullMaterial) {
                $validator->errors()->add(
                    "items.{$index}.material_code",
                    "Bahan (material_code) wajib diisi untuk produk {$product->code}."
                );
            }

            return;
        }

        $allowedMaterials = $product->materials->pluck('code')->all();
        if (! in_array($materialCode, $allowedMaterials, true)) {
            $validator->errors()->add(
                "items.{$index}.material_code",
                "Bahan {$materialCode} tidak sesuai untuk produk {$product->code}."
            );
        }
    }

    /**
     * Validate size_mode against product's size_mode, chart sizes vs quantity, and custom_spec constraints.
     *
     * @param  array<string, mixed>  $item
     */
    private function validateItemSizing(Validator $validator, int|string $index, Product $product, array $item): void
    {
        $sizeMode = $item['size_mode'] ?? null;
        $sizes = $item['sizes'] ?? null;
        $customSpec = $item['custom_spec'] ?? null;
        $quantity = $item['quantity'] ?? null;

        if (! in_array($sizeMode, OrderItem::SIZE_MODES, true)) {
            return;
        }

        $expectedSizeMode = $product->size_mode ?: OrderItem::SIZE_MODE_CHART;

        if ($sizeMode !== $expectedSizeMode) {
            $validator->errors()->add(
                "items.{$index}.size_mode",
                "Produk {$product->code} harus menggunakan size_mode {$expectedSizeMode}."
            );

            return;
        }

        if ($sizeMode === OrderItem::SIZE_MODE_CHART) {
            $this->validateChartSizes($validator, $index, $product, $sizes, $quantity);

            return;
        }

        if (is_array($sizes) && $sizes !== []) {
            $validator->errors()->add(
                "items.{$index}.sizes",
                "Ukuran (sizes) harus dikosongkan untuk produk {$product->code}."
            );
        }

        if ($sizeMode === OrderItem::SIZE_MODE_CUSTOM && $product->code === 'ID_CARD') {
            $width = is_array($customSpec) ? ($customSpec['width_cm'] ?? null) : null;
            $height = is_array($customSpec) ? ($customSpec['height_cm'] ?? null) : null;

            if (! is_numeric($width) || (float) $width <= 0) {
                $validator->errors()->add(
                    "items.{$index}.custom_spec.width_cm",
                    'Lebar ID Card (width_cm) wajib diisi dan harus lebih dari 0.'
                );
            }

            if (! is_numeric($height) || (float) $height <= 0) {
                $validator->errors()->add(
                    "items.{$index}.custom_spec.height_cm",
                    'Tinggi ID Card (height_cm) wajib diisi dan harus lebih dari 0.'
                );
            }
        }
    }

    /**
     * Validate that chart sizes are non-empty, allowed for the product, and sum to quantity.
     */
    private function validateChartSizes(
        Validator $validator,
        int|string $index,
        Product $product,
        mixed $sizes,
        mixed $quantity,
    ): void {
        if (! is_array($sizes) || $sizes === []) {
            $validator->errors()->add(
                "items.{$index}.sizes",
                'Rincian ukuran (sizes) wajib diisi untuk mode chart.'
            );

            return;
        }

        $allowedSizes = $product->sizeCharts->pluck('size_code')->all();
        $total = 0;

        foreach ($sizes as $sizeCode => $sizeQty) {
            if (! in_array((string) $sizeCode, $allowedSizes, true)) {
                $validator->errors()->add(
                    "items.{$index}.sizes",
                    "Ukuran {$sizeCode} tidak valid untuk produk {$product->code}."
                );
            }

            if (is_int($sizeQty) || (is_string($sizeQty) && ctype_digit($sizeQty))) {
                $total += (int) $sizeQty;
            }
        }

        if (is_numeric($quantity) && (int) $quantity > 0 && $total !== (int) $quantity) {
            $validator->errors()->add(
                "items.{$index}.sizes",
                "Total jumlah ukuran ({$total}) harus sama dengan quantity ({$quantity})."
            );
        }
    }
}
