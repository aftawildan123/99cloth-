<?php

namespace App\Services;

use App\Models\Material;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Shared business logic for normalizing, persisting, and updating orders.
 */
class OrderService
{
    /** @var array<string, string> */
    public const SIZE_ALIASES = [
        '2XL' => 'XXL',
        '3XL' => 'XXXL',
        '4XL' => 'XXXXL',
    ];

    /**
     * Allowed sequential status transitions.
     *
     * @var array<string, list<string>>
     */
    public const STATUS_TRANSITIONS = [
        Order::STATUS_DRAFT => [Order::STATUS_KONSULTASI, Order::STATUS_DIBATALKAN],
        Order::STATUS_KONSULTASI => [Order::STATUS_MENUNGGU_DP, Order::STATUS_DIBATALKAN],
        Order::STATUS_MENUNGGU_DP => [Order::STATUS_DESAIN, Order::STATUS_DIBATALKAN],
        Order::STATUS_DESAIN => [Order::STATUS_VALIDASI_DESAIN, Order::STATUS_DIBATALKAN],
        Order::STATUS_VALIDASI_DESAIN => [Order::STATUS_PRODUKSI, Order::STATUS_DIBATALKAN],
        Order::STATUS_PRODUKSI => [Order::STATUS_MENUNGGU_PELUNASAN, Order::STATUS_DIBATALKAN],
        Order::STATUS_MENUNGGU_PELUNASAN => [Order::STATUS_SELESAI, Order::STATUS_DIBATALKAN],
        Order::STATUS_SELESAI => [],
        Order::STATUS_DIBATALKAN => [],
    ];

    /**
     * Normalize a size code (e.g., 2XL -> XXL, 3XL -> XXXL, 4XL -> XXXXL).
     */
    public function normalizeSizeCode(string $sizeCode): string
    {
        $normalized = strtoupper(trim($sizeCode));

        return self::SIZE_ALIASES[$normalized] ?? $normalized;
    }

    /**
     * Normalize size map keys and merge quantities for alias equivalents.
     *
     * @param  array<string, mixed>|null  $sizes
     * @return array<string, mixed>|null
     */
    public function normalizeSizes(?array $sizes): ?array
    {
        if ($sizes === null) {
            return null;
        }

        $normalized = [];

        foreach ($sizes as $code => $qty) {
            $canonical = $this->normalizeSizeCode((string) $code);

            if (array_key_exists($canonical, $normalized) && is_numeric($normalized[$canonical]) && is_numeric($qty)) {
                $normalized[$canonical] = (int) $normalized[$canonical] + (int) $qty;
            } else {
                $normalized[$canonical] = is_numeric($qty) && (string) (int) $qty === (string) $qty
                    ? (int) $qty
                    : $qty;
            }
        }

        return $normalized;
    }

    /**
     * Parse a Ymd date string (e.g. 20261220) into a CarbonImmutable instance.
     */
    public function parseYmdDate(string $ymd): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Ymd', $ymd);
    }

    /**
     * Generate a unique sequential order code matching historical format (e.g. ORD-2026-0056).
     */
    public function generateOrderCode(CarbonInterface $orderDate): string
    {
        $year = $orderDate->format('Y');
        $prefix = "ORD-{$year}-";

        $existingCodes = Order::query()
            ->where('order_code', 'like', $prefix.'%')
            ->lockForUpdate()
            ->pluck('order_code');

        $maxSeq = 0;
        foreach ($existingCodes as $existingCode) {
            if (preg_match('/^ORD-'.$year.'-(\d+)$/', (string) $existingCode, $matches) === 1) {
                $seq = (int) $matches[1];
                if ($seq > $maxSeq) {
                    $maxSeq = $seq;
                }
            }
        }

        $nextSeq = $maxSeq + 1;
        do {
            $code = sprintf('%s%04d', $prefix, $nextSeq);
            $nextSeq++;
        } while (Order::query()->where('order_code', $code)->exists());

        return $code;
    }

    /**
     * Create an order along with its items, sizes, and initial status history atomically.
     *
     * @param  array<string, mixed>  $data
     */
    public function createOrder(
        array $data,
        string $source = Order::SOURCE_MANUAL,
        bool $forceNullPrice = false,
    ): Order {
        $createdOrder = DB::transaction(function () use ($data, $source, $forceNullPrice): Order {
            $orderDate = $this->parseYmdDate((string) $data['order_date']);
            $deadline = ! empty($data['deadline'])
                ? $this->parseYmdDate((string) $data['deadline'])->toDateString()
                : null;
            $completionDate = isset($data['completion_date']) && $data['completion_date'] !== ''
                ? $this->parseYmdDate((string) $data['completion_date'])->toDateString()
                : null;

            $status = $source === Order::SOURCE_CHATBOT
                ? Order::STATUS_DRAFT
                : ($data['status'] ?? Order::STATUS_DRAFT);

            $order = Order::create([
                'order_code' => $data['order_code'] ?? $this->generateOrderCode($orderDate),
                'draft_id' => $data['draft_id'] ?? null,
                'source' => $source,
                'customer_name' => $data['customer_name'],
                'customer_contact' => $data['customer_contact'] ?? null,
                'customer_whatsapp' => $data['customer_whatsapp'] ?? null,
                'pic_name' => $data['pic_name'] ?? null,
                'order_date' => $orderDate->toDateString(),
                'deadline' => $deadline,
                'pickup_time' => $data['pickup_time'] ?? null,
                'completion_date' => $completionDate,
                'status' => $status,
                'down_payment' => $data['down_payment'] ?? null,
                'total_payment' => $data['total_payment'] ?? null,
                'order_summary' => $data['order_summary'] ?? null,
                'source_created_at' => $data['source_created_at'] ?? null,
                'tracking_token' => $data['tracking_token'] ?? Str::random(43),
            ]);

            if (! empty($data['created_at'])) {
                $order->created_at = CarbonImmutable::parse((string) $data['created_at']);
                $order->saveQuietly();
            }

            $this->syncOrderItems($order, $data['items'], $forceNullPrice);

            $order->statusHistories()->create([
                'status' => $status,
                'note' => 'Pesanan dibuat',
                'created_at' => now(),
            ]);

            return $order->load(['items.product', 'items.material', 'items.sizes', 'statusHistories']);
        });

        $this->syncDatasetSafely($createdOrder);

        return $createdOrder;
    }

    /**
     * Update an existing order header and replace all of its items atomically.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateOrder(Order $order, array $data): Order
    {
        $updatedOrder = DB::transaction(function () use ($order, $data): Order {
            $orderDate = $this->parseYmdDate((string) $data['order_date']);
            $deadline = ! empty($data['deadline'])
                ? $this->parseYmdDate((string) $data['deadline'])->toDateString()
                : null;
            $completionDate = array_key_exists('completion_date', $data)
                ? ($data['completion_date'] ? $this->parseYmdDate((string) $data['completion_date'])->toDateString() : null)
                : $order->completion_date?->toDateString();

            $newStatus = $data['status'] ?? $order->status;
            $statusChanged = $newStatus !== $order->status;

            $order->update([
                'customer_name' => $data['customer_name'],
                'customer_contact' => $data['customer_contact'] ?? $order->customer_contact,
                'customer_whatsapp' => array_key_exists('customer_whatsapp', $data) ? $data['customer_whatsapp'] : $order->customer_whatsapp,
                'pic_name' => array_key_exists('pic_name', $data) ? $data['pic_name'] : $order->pic_name,
                'order_date' => $orderDate->toDateString(),
                'deadline' => $deadline,
                'pickup_time' => array_key_exists('pickup_time', $data) ? $data['pickup_time'] : $order->pickup_time,
                'completion_date' => $completionDate,
                'status' => $newStatus,
                'down_payment' => array_key_exists('down_payment', $data) ? $data['down_payment'] : $order->down_payment,
                'total_payment' => array_key_exists('total_payment', $data) ? $data['total_payment'] : $order->total_payment,
                'order_summary' => array_key_exists('order_summary', $data) ? $data['order_summary'] : $order->order_summary,
                'admin_notes' => array_key_exists('admin_notes', $data) ? $data['admin_notes'] : $order->admin_notes,
            ]);

            $order->items()->delete();
            $this->syncOrderItems($order, $data['items'], false);

            if ($statusChanged) {
                $order->statusHistories()->create([
                    'status' => $newStatus,
                    'note' => 'Status diperbarui melalui edit pesanan',
                    'created_at' => now(),
                ]);
            }

            return $order->load(['items.product', 'items.material', 'items.sizes', 'statusHistories']);
        });

        $this->syncDatasetSafely($updatedOrder ?? $order);

        return $updatedOrder ?? $order;
    }

    /**
     * Transition an order status sequentially and record status history.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException
     */
    public function updateStatus(Order $order, array $data): Order
    {
        $nextStatus = (string) $data['status'];
        $allowedNext = self::STATUS_TRANSITIONS[$order->status] ?? [];

        if (! in_array($nextStatus, $allowedNext, true)) {
            $allowedText = $allowedNext === []
                ? 'tidak ada (status akhir)'
                : implode(', ', $allowedNext);

            throw ValidationException::withMessages([
                'status' => [
                    "Perubahan status dari '{$order->status}' ke '{$nextStatus}' tidak diizinkan. Status berikutnya yang valid: {$allowedText}.",
                ],
            ]);
        }

        $downPayment = array_key_exists('down_payment', $data) && $data['down_payment'] !== null
            ? (float) $data['down_payment']
            : ($order->down_payment !== null ? (float) $order->down_payment : null);

        $totalPayment = array_key_exists('total_payment', $data) && $data['total_payment'] !== null
            ? (float) $data['total_payment']
            : ($order->total_payment !== null ? (float) $order->total_payment : null);

        if ($nextStatus === Order::STATUS_DESAIN && $totalPayment !== null && $totalPayment > 0) {
            $minPercent = (int) config('business.min_deposit_percent', 50);
            $minDeposit = $totalPayment * ($minPercent / 100);

            if ($downPayment === null || $downPayment < $minDeposit) {
                throw ValidationException::withMessages([
                    'down_payment' => [
                        "Pembayaran DP minimal {$minPercent}% dari total pembayaran sebelum masuk tahap desain.",
                    ],
                ]);
            }
        }

        $updatedOrder = DB::transaction(function () use ($order, $nextStatus, $data, $downPayment, $totalPayment): Order {
            $updates = [
                'status' => $nextStatus,
            ];

            if ($downPayment !== null) {
                $updates['down_payment'] = $downPayment;
            }
            if ($totalPayment !== null) {
                $updates['total_payment'] = $totalPayment;
            }
            if (array_key_exists('admin_notes', $data)) {
                $updates['admin_notes'] = $data['admin_notes'];
            }
            if ($nextStatus === Order::STATUS_SELESAI && $order->completion_date === null) {
                $updates['completion_date'] = now()->toDateString();
            }

            $order->update($updates);

            $order->statusHistories()->create([
                'status' => $nextStatus,
                'note' => $data['note'] ?? null,
                'created_at' => now(),
            ]);

            return $order->load(['items.product', 'items.material', 'items.sizes', 'statusHistories']);
        });

        $this->syncDatasetSafely($updatedOrder);

        return $updatedOrder;
    }

    private function syncDatasetSafely(Order $order): void
    {
        try {
            app(DatasetBuilder::class)->syncOrder($order);
        } catch (\Throwable $exception) {
            Log::error('Gagal menyinkronkan pesanan ke dataset_items.', [
                'order_id' => $order->id,
                'order_code' => $order->order_code,
                'error' => $exception->getMessage(),
            ]);
        }
    }

    /**
     * Persist validated order items and their size breakdowns.
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    private function syncOrderItems(Order $order, array $items, bool $forceNullPrice): void
    {
        $productCodes = array_values(array_unique(array_column($items, 'product_code')));
        $productsByCode = Product::query()
            ->whereIn('code', $productCodes)
            ->get()
            ->keyBy('code');

        $materialCodes = array_values(array_unique(array_filter(
            array_column($items, 'material_code'),
            fn (mixed $code): bool => is_string($code) && $code !== ''
        )));
        $materialsByCode = $materialCodes === []
            ? collect()
            : Material::query()->whereIn('code', $materialCodes)->get()->keyBy('code');

        foreach ($items as $itemData) {
            /** @var Product|null $product */
            $product = $productsByCode->get($itemData['product_code']);
            if ($product === null) {
                throw new \RuntimeException("Produk '{$itemData['product_code']}' tidak ditemukan di master produk.");
            }
            $materialCode = $itemData['material_code'] ?? null;
            $material = is_string($materialCode) && $materialCode !== ''
                ? $materialsByCode->get($materialCode)
                : null;

            $sizeMode = $itemData['size_mode'];

            $orderItem = $order->items()->create([
                'product_id' => $product->id,
                'material_id' => $material?->id,
                'variant' => $itemData['variant'] ?? null,
                'color_name' => $itemData['color_name'] ?? null,
                'quantity' => (int) $itemData['quantity'],
                'size_mode' => $sizeMode,
                'custom_spec' => $sizeMode === OrderItem::SIZE_MODE_CUSTOM
                    ? ($itemData['custom_spec'] ?? null)
                    : null,
                'notes' => $itemData['notes'] ?? null,
                'unit_price_estimate' => $forceNullPrice
                    ? null
                    : ($itemData['unit_price_estimate'] ?? null),
            ]);

            if ($sizeMode === OrderItem::SIZE_MODE_CHART && is_array($itemData['sizes'] ?? null)) {
                foreach ($itemData['sizes'] as $sizeCode => $qty) {
                    $intQty = (int) $qty;
                    if ($intQty > 0) {
                        $orderItem->sizes()->create([
                            'size_code' => (string) $sizeCode,
                            'quantity' => $intQty,
                        ]);
                    }
                }
            }
        }
    }
}
