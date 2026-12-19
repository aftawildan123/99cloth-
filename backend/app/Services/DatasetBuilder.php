<?php

namespace App\Services;

use App\Models\DatasetItem;
use App\Models\Order;
use App\Models\OrderItem;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Synchronizes completed orders into the living dataset_items table.
 */
class DatasetBuilder
{
    /**
     * Sync a single order into dataset_items (origin = 'aktif').
     * Removes existing aktif rows when status is no longer 'selesai'.
     */
    public function syncOrder(Order $order): void
    {
        if ($order->status !== Order::STATUS_SELESAI) {
            DatasetItem::query()
                ->where('origin', DatasetItem::ORIGIN_AKTIF)
                ->where('order_code', $order->order_code)
                ->delete();

            return;
        }

        $order->loadMissing(['items.product', 'items.material', 'items.sizes']);

        $orderDate = Carbon::parse($order->order_date)->startOfDay();
        $deadline = Carbon::parse($order->deadline ?? $order->order_date)->startOfDay();
        $completionDate = Carbon::parse($order->completion_date ?? now())->startOfDay();

        $durasi = (int) $orderDate->diffInDays($completionDate, false);
        $delayDays = (int) $deadline->diffInDays($completionDate, false);
        $statusKetepatan = $delayDays <= 0 ? 'Tepat waktu' : 'Terlambat';
        $tipeCustomer = $this->resolveCustomerType((string) $order->customer_name);

        $downPayment = (int) ($order->down_payment ?? 0);
        $hasTotalPayment = $order->total_payment !== null;
        $totalPayment = (int) ($order->total_payment ?? 0);
        $remainingPayment = $totalPayment - $downPayment;

        $totalQty = 0;
        $itemsTotalSum = 0;
        $allHaveUnitPrice = $order->items->isNotEmpty();

        $pendingRows = [];

        foreach ($order->items as $item) {
            $productCode = $item->product?->code ?? 'LAINNYA';
            $productType = strtolower($productCode);
            $produkLabel = $item->product?->name ?? $productCode;
            $material = $this->resolveMaterial($item->material?->code);
            $variant = filled($item->variant)
                ? trim((string) $item->variant)
                : (string) config('dataset.default_variant', 'reguler');

            $unitPrice = $item->unit_price_estimate !== null
                ? (int) round((float) $item->unit_price_estimate)
                : null;

            if ($unitPrice === null) {
                $allHaveUnitPrice = false;
            }

            if ($item->size_mode === OrderItem::SIZE_MODE_CHART && $item->sizes->isNotEmpty()) {
                foreach ($item->sizes as $sizeRow) {
                    $qty = (int) $sizeRow->quantity;
                    if ($qty <= 0) {
                        continue;
                    }
                    $subtotal = $unitPrice !== null ? $qty * $unitPrice : null;
                    $totalQty += $qty;
                    if ($subtotal !== null) {
                        $itemsTotalSum += $subtotal;
                    }

                    $pendingRows[] = [
                        'product_type' => $productType,
                        'produk_label' => $produkLabel,
                        'material' => $material,
                        'variant' => $variant,
                        'size' => (string) $sizeRow->size_code,
                        'quantity' => $qty,
                        'unit_price' => $unitPrice,
                        'subtotal' => $subtotal,
                    ];
                }
            } else {
                $qty = (int) $item->quantity;
                $subtotal = $unitPrice !== null ? $qty * $unitPrice : null;
                $totalQty += $qty;
                if ($subtotal !== null) {
                    $itemsTotalSum += $subtotal;
                }

                $pendingRows[] = [
                    'product_type' => $productType,
                    'produk_label' => $produkLabel,
                    'material' => $material,
                    'variant' => $variant,
                    'size' => null,
                    'quantity' => $qty,
                    'unit_price' => $unitPrice,
                    'subtotal' => $subtotal,
                ];
            }
        }

        $itemsTotal = $allHaveUnitPrice ? $itemsTotalSum : null;
        $selisih = ($hasTotalPayment && $itemsTotal !== null) ? ($totalPayment - $itemsTotal) : null;
        $isMatch = $hasTotalPayment && $itemsTotal !== null && $selisih === 0;

        $now = now();
        $records = array_map(fn (array $row): array => [
            'origin' => DatasetItem::ORIGIN_AKTIF,
            'order_code' => $order->order_code,
            'product_type' => substr($row['product_type'], 0, 30),
            'produk_label' => substr($row['produk_label'], 0, 60),
            'material' => substr($row['material'], 0, 40),
            'variant' => substr($row['variant'], 0, 30),
            'size' => $row['size'] !== null ? substr($row['size'], 0, 10) : null,
            'quantity' => $row['quantity'],
            'unit_price' => $row['unit_price'],
            'subtotal' => $row['subtotal'],
            'customer_name' => substr((string) $order->customer_name, 0, 150),
            'pic_name' => $order->pic_name ? substr((string) $order->pic_name, 0, 100) : null,
            'order_date' => $orderDate->toDateString(),
            'deadline' => $deadline->toDateString(),
            'completion_date' => $completionDate->toDateString(),
            'status' => Order::STATUS_SELESAI,
            'down_payment' => $downPayment,
            'total_payment' => $totalPayment,
            'remaining_payment' => $remainingPayment,
            'order_year' => (int) $orderDate->year,
            'order_month' => (int) $orderDate->month,
            'durasi_pengerjaan' => $durasi,
            'delay_days' => $delayDays,
            'status_ketepatan' => $statusKetepatan,
            'tipe_customer' => $tipeCustomer,
            'items_total' => $itemsTotal,
            'total_qty' => $totalQty,
            'selisih' => $selisih,
            'is_match' => $isMatch,
            'created_at' => $now,
            'updated_at' => $now,
        ], $pendingRows);

        DB::transaction(function () use ($order, $records): void {
            DatasetItem::query()
                ->where('origin', DatasetItem::ORIGIN_AKTIF)
                ->where('order_code', $order->order_code)
                ->delete();

            if ($records !== []) {
                DatasetItem::query()->insert($records);
            }
        });
    }

    private function resolveMaterial(?string $materialCode): string
    {
        if ($materialCode === null || trim($materialCode) === '') {
            return '-';
        }

        $upper = strtoupper(trim($materialCode));
        $map = config('dataset.material_map', []);

        return $map[$upper] ?? strtolower($upper);
    }

    private function resolveCustomerType(string $customerName): string
    {
        $upper = strtoupper(trim($customerName));
        if (str_starts_with($upper, 'BEM')) {
            return 'BEM';
        }
        if (str_starts_with($upper, 'HMP')) {
            return 'HMP';
        }

        return 'Lainnya';
    }
}
