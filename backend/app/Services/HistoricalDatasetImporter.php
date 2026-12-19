<?php

namespace App\Services;

use App\Models\Material;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Imports historical orders from database/seeders/data/historical_orders.json idempotently.
 */
class HistoricalDatasetImporter
{
    /** @var array<string, string> */
    private const PRODUCT_MAP = [
        'jersey' => 'JERSEY',
        'kaos' => 'KAOS',
        'pdh' => 'PDH',
        'polo' => 'POLO',
        'work_tshirt' => 'WORK_TSHIRT',
    ];

    /** @var array<string, string> */
    private const MATERIAL_MAP = [
        'american_drill' => 'AMERICAN_DRILL',
        'cotton_combed' => 'COTTON_COMBED',
        'milano' => 'UV_MILANO',
        'nagata_drill' => 'NAGATA',
    ];

    /**
     * Import historical orders and line items into MySQL.
     *
     * @return array{imported: int, skipped: int}
     */
    public function import(?string $jsonPath = null): array
    {
        $path = $jsonPath ?: database_path('seeders/data/historical_orders.json');

        if (! is_file($path)) {
            throw new RuntimeException("File dataset historis tidak ditemukan: {$path}");
        }

        $rawJson = preg_replace('/^\xEF\xBB\xBF/', '', File::get($path)) ?? '';
        $payload = json_decode($rawJson, true, 512, JSON_THROW_ON_ERROR);
        $orders = $payload['orders'] ?? [];
        $rawItems = $payload['items'] ?? [];

        $productsByCode = Product::query()->pluck('id', 'code');
        $materialsByCode = Material::query()->pluck('id', 'code');

        // Group size rows by order_id -> item group key (product_type|material|variant|unit_price)
        $itemsByOrder = [];
        foreach ($rawItems as $row) {
            $orderCode = (string) ($row['order_id'] ?? '');
            if ($orderCode === '') {
                continue;
            }

            $groupKey = implode('|', [
                (string) ($row['product_type'] ?? ''),
                (string) ($row['material'] ?? ''),
                (string) ($row['variant'] ?? ''),
                (string) ($row['unit_price'] ?? ''),
            ]);

            if (! isset($itemsByOrder[$orderCode][$groupKey])) {
                $itemsByOrder[$orderCode][$groupKey] = [
                    'product_type' => strtolower(trim((string) ($row['product_type'] ?? ''))),
                    'material' => strtolower(trim((string) ($row['material'] ?? ''))),
                    'variant' => isset($row['variant']) && $row['variant'] !== '' ? (string) $row['variant'] : null,
                    'unit_price' => is_numeric($row['unit_price'] ?? null) ? (float) $row['unit_price'] : null,
                    'sizes' => [],
                    'quantity' => 0,
                ];
            }

            $sizeCode = strtoupper(trim((string) ($row['size'] ?? '')));
            $qty = (int) round((float) ($row['quantity'] ?? 0));

            if ($qty > 0 && $sizeCode !== '') {
                $itemsByOrder[$orderCode][$groupKey]['sizes'][$sizeCode] =
                    ($itemsByOrder[$orderCode][$groupKey]['sizes'][$sizeCode] ?? 0) + $qty;
                $itemsByOrder[$orderCode][$groupKey]['quantity'] += $qty;
            }
        }

        $existingCodes = Order::query()
            ->whereIn('order_code', array_column($orders, 'order_id'))
            ->pluck('order_code')
            ->flip();

        $imported = 0;
        $skipped = 0;

        DB::transaction(function () use (
            $orders,
            $itemsByOrder,
            $productsByCode,
            $materialsByCode,
            $existingCodes,
            &$imported,
            &$skipped,
        ): void {
            foreach ($orders as $row) {
                $orderCode = (string) ($row['order_id'] ?? '');
                if ($orderCode === '' || $existingCodes->has($orderCode)) {
                    $skipped++;
                    continue;
                }

                $orderDate = $this->parseExcelDate($row['order_date'] ?? null);
                $deadline = $this->parseExcelDate($row['deadline'] ?? null) ?? $orderDate;
                $completionDate = $this->parseExcelDate($row['completion_date'] ?? null);
                $status = strtolower(trim((string) ($row['status'] ?? Order::STATUS_SELESAI)));

                $order = Order::create([
                    'order_code' => $orderCode,
                    'source' => Order::SOURCE_MANUAL,
                    'customer_name' => (string) ($row['customer_name'] ?? 'Pelanggan Historis'),
                    'pic_name' => $row['pic_name'] ?? null,
                    'order_date' => $orderDate,
                    'deadline' => $deadline,
                    'completion_date' => $completionDate,
                    'status' => in_array($status, Order::STATUSES, true) ? $status : Order::STATUS_SELESAI,
                    'down_payment' => is_numeric($row['down_payment'] ?? null) ? (float) $row['down_payment'] : null,
                    'total_payment' => is_numeric($row['total_payment'] ?? null) ? (float) $row['total_payment'] : null,
                    'tracking_token' => Str::random(43),
                ]);

                foreach ($itemsByOrder[$orderCode] ?? [] as $group) {
                    $productCode = self::PRODUCT_MAP[$group['product_type']] ?? strtoupper($group['product_type']);
                    $materialCode = self::MATERIAL_MAP[$group['material']] ?? strtoupper($group['material']);

                    $productId = $productsByCode->get($productCode);
                    if (! $productId) {
                        continue;
                    }

                    $orderItem = $order->items()->create([
                        'product_id' => $productId,
                        'material_id' => $materialsByCode->get($materialCode),
                        'variant' => $group['variant'],
                        'quantity' => $group['quantity'],
                        'size_mode' => OrderItem::SIZE_MODE_CHART,
                        'unit_price_estimate' => $group['unit_price'],
                    ]);

                    foreach ($group['sizes'] as $sizeCode => $qty) {
                        $orderItem->sizes()->create([
                            'size_code' => $sizeCode,
                            'quantity' => $qty,
                        ]);
                    }
                }

                $order->statusHistories()->create([
                    'status' => $order->status,
                    'note' => 'Data historis diimpor',
                    'created_at' => $completionDate ? CarbonImmutable::parse($completionDate) : now(),
                ]);

                $imported++;
            }
        });

        return [
            'imported' => $imported,
            'skipped' => $skipped,
        ];
    }

    private function parseExcelDate(mixed $serial): ?string
    {
        if (! is_numeric($serial)) {
            return null;
        }

        $days = (int) round((float) $serial);
        if ($days <= 0) {
            return null;
        }

        return CarbonImmutable::create(1899, 12, 30)->addDays($days)->toDateString();
    }
}
