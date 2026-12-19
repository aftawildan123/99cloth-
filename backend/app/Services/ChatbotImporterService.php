<?php

namespace App\Services;

use App\Models\ChatLog;
use App\Models\ChatSession;
use App\Models\Order;
use App\Models\OrderItem;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PDO;
use RuntimeException;
use Throwable;

/**
 * Imports confirmed chatbot orders from FastAPI /chat responses or its SQLite store into the database.
 */
class ChatbotImporterService
{
    public function __construct(private readonly OrderService $orderService) {}

    /**
     * Import a confirmed order from a chatbot POST /chat response.
     * Supports both the OpenAPI `response.order` schema and the legacy `state === 'selesai'` format.
     *
     * @param  array<string, mixed>  $chatResponse
     * @return array{order: Order, created: bool}
     */
    public function importFromChatResponse(array $chatResponse, ?string $sessionId = null): array
    {
        $trackingToken = isset($chatResponse['tracking_token']) && is_string($chatResponse['tracking_token'])
            ? $chatResponse['tracking_token']
            : null;

        if (is_array($chatResponse['order'] ?? null) && ! empty($chatResponse['order']['order_code'])) {
            return $this->importFromOrderSubmission($chatResponse['order'], $trackingToken, $sessionId);
        }

        $orderCode = (string) ($chatResponse['order_code'] ?? '');
        $draft = is_array($chatResponse['draft'] ?? null) ? $chatResponse['draft'] : [];

        if (! isset($draft['order_summary']) && isset($chatResponse['order_summary'])) {
            $draft['order_summary'] = $chatResponse['order_summary'];
        }

        return $this->importDraftRecord($orderCode, $trackingToken, $draft, null, $sessionId);
    }

    /**
     * Persist a confirmed OrderSubmission payload atomically and idempotently.
     * Never duplicates items or overwrites an order's admin-updated status.
     *
     * @param  array<string, mixed>  $orderPayload
     * @return array{order: Order, created: bool}
     */
    public function importFromOrderSubmission(
        array $orderPayload,
        ?string $trackingToken = null,
        ?string $sessionId = null,
    ): array {
        $orderCode = trim((string) ($orderPayload['order_code'] ?? ''));
        if ($orderCode === '') {
            throw new RuntimeException('order_code pesanan dari chatbot kosong.');
        }

        $existing = Order::query()
            ->where('draft_id', $orderCode)
            ->orWhere('order_code', $orderCode)
            ->first();

        if ($existing !== null) {
            if ($sessionId !== null && $sessionId !== '') {
                $this->linkChatRecords($sessionId, $existing);
            }

            return [
                'order' => $existing->load(['items.product', 'items.material', 'items.sizes', 'statusHistories']),
                'created' => false,
            ];
        }

        $rawCreatedAt = isset($orderPayload['created_at']) && is_string($orderPayload['created_at'])
            ? trim($orderPayload['created_at'])
            : null;

        $orderDateYmd = $this->resolveOrderDateYmd($orderCode, $rawCreatedAt);
        $deadlineYmd = $this->resolveDeadlineYmd($orderPayload['deadline'] ?? null, $orderDateYmd);
        $pickupTime = isset($orderPayload['pickup_time']) && is_string($orderPayload['pickup_time']) && trim($orderPayload['pickup_time']) !== ''
            ? substr(trim($orderPayload['pickup_time']), 0, 5)
            : null;

        $items = $this->normalizeOrderItems($orderPayload['items'] ?? []);
        if ($items === []) {
            throw new RuntimeException('Daftar item pesanan dari chatbot kosong.');
        }

        $totalEstimate = isset($orderPayload['total_estimate']) && is_numeric($orderPayload['total_estimate'])
            ? (int) round((float) $orderPayload['total_estimate'])
            : null;

        $customerWhatsapp = isset($orderPayload['customer_whatsapp']) && is_string($orderPayload['customer_whatsapp']) && trim($orderPayload['customer_whatsapp']) !== ''
            ? substr(trim($orderPayload['customer_whatsapp']), 0, 30)
            : null;

        try {
            $order = DB::transaction(function () use (
                $orderCode,
                $trackingToken,
                $orderPayload,
                $rawCreatedAt,
                $orderDateYmd,
                $deadlineYmd,
                $pickupTime,
                $items,
                $totalEstimate,
                $customerWhatsapp,
                $sessionId,
            ): Order {
                $order = $this->orderService->createOrder([
                    'draft_id' => $orderCode,
                    'customer_name' => (string) ($orderPayload['customer_name'] ?? 'Pelanggan Chatbot'),
                    'customer_contact' => $customerWhatsapp,
                    'customer_whatsapp' => $customerWhatsapp,
                    'order_date' => $orderDateYmd,
                    'deadline' => $deadlineYmd,
                    'pickup_time' => $pickupTime,
                    'status' => Order::STATUS_DRAFT,
                    'total_payment' => $totalEstimate,
                    'order_summary' => $orderPayload['order_summary'] ?? null,
                    'created_at' => $rawCreatedAt,
                    'source_created_at' => $rawCreatedAt,
                    'tracking_token' => $trackingToken ?: Str::random(43),
                    'items' => $items,
                ], Order::SOURCE_CHATBOT, false);

                if ($sessionId !== null && $sessionId !== '') {
                    $this->linkChatRecords($sessionId, $order);
                }

                return $order;
            });

            return ['order' => $order, 'created' => true];
        } catch (UniqueConstraintViolationException) {
            $concurrentExisting = Order::query()
                ->where('draft_id', $orderCode)
                ->orWhere('order_code', $orderCode)
                ->firstOrFail();

            if ($sessionId !== null && $sessionId !== '') {
                $this->linkChatRecords($sessionId, $concurrentExisting);
            }

            return [
                'order' => $concurrentExisting->load(['items.product', 'items.material', 'items.sizes', 'statusHistories']),
                'created' => false,
            ];
        }
    }

    /**
     * Sync all confirmed orders from the chatbot's SQLite database (data/orders.sqlite3).
     *
     * @return array{imported: int, skipped: int, errors: list<string>}
     */
    public function syncFromSqlite(?string $sqlitePath = null): array
    {
        $path = $sqlitePath ?: (string) config('services.chatbot.sqlite_path', '');

        if ($path === '' || ! is_file($path)) {
            throw new RuntimeException(
                $path === ''
                    ? 'CHATBOT_SQLITE_PATH belum dikonfigurasi.'
                    : "File SQLite chatbot tidak ditemukan di: {$path}"
            );
        }

        $pdo = new PDO('sqlite:'.$path, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        $rows = $pdo->query(
            'SELECT order_code, tracking_token, draft, status, created_at, updated_at FROM orders'
        )->fetchAll();

        $imported = 0;
        $skipped = 0;
        $errors = [];

        foreach ($rows as $row) {
            $orderCode = (string) ($row['order_code'] ?? '');
            $trackingToken = isset($row['tracking_token']) ? (string) $row['tracking_token'] : null;
            $rawDraft = $row['draft'] ?? '{}';

            try {
                $draft = is_string($rawDraft)
                    ? json_decode($rawDraft, true, 512, JSON_THROW_ON_ERROR)
                    : (is_array($rawDraft) ? $rawDraft : []);

                $result = $this->importDraftRecord(
                    $orderCode,
                    $trackingToken,
                    $draft,
                    $row['created_at'] ?? null,
                    null
                );

                if ($result['created']) {
                    $imported++;
                } else {
                    $skipped++;
                }
            } catch (Throwable $e) {
                $errors[] = "{$orderCode}: {$e->getMessage()}";
            }
        }

        return [
            'imported' => $imported,
            'skipped' => $skipped,
            'errors' => $errors,
        ];
    }

    /**
     * Persist one chatbot draft idempotently into the database.
     *
     * @param  array<string, mixed>  $draft
     * @return array{order: Order, created: bool}
     */
    public function importDraftRecord(
        string $orderCode,
        ?string $trackingToken,
        array $draft,
        ?string $createdAt = null,
        ?string $sessionId = null,
    ): array {
        if ($orderCode === '') {
            throw new RuntimeException('order_code chatbot kosong.');
        }

        $existing = Order::query()
            ->where('order_code', $orderCode)
            ->orWhere('draft_id', $orderCode)
            ->when($trackingToken !== null && $trackingToken !== '', fn ($q) => $q->orWhere('tracking_token', $trackingToken))
            ->first();

        if ($existing !== null) {
            if ($sessionId !== null && $sessionId !== '') {
                $this->linkChatRecords($sessionId, $existing);
            }

            return [
                'order' => $existing->load(['items.product', 'items.material', 'items.sizes', 'statusHistories']),
                'created' => false,
            ];
        }

        $orderDateYmd = $this->resolveOrderDateYmd($orderCode, $createdAt);
        $deadlineYmd = $this->resolveDeadlineYmd($draft['deadline'] ?? null, $orderDateYmd);
        $items = $this->normalizeOrderItems($draft['items'] ?? [], true);

        $order = DB::transaction(function () use (
            $orderCode,
            $trackingToken,
            $draft,
            $createdAt,
            $orderDateYmd,
            $deadlineYmd,
            $items,
            $sessionId,
        ): Order {
            $customerWhatsapp = isset($draft['customer_whatsapp']) && is_string($draft['customer_whatsapp']) && trim($draft['customer_whatsapp']) !== ''
                ? substr(trim($draft['customer_whatsapp']), 0, 30)
                : null;

            $order = $this->orderService->createOrder([
                'draft_id' => $orderCode,
                'customer_name' => (string) ($draft['customer_name'] ?? 'Pelanggan Chatbot'),
                'customer_contact' => $customerWhatsapp,
                'customer_whatsapp' => $customerWhatsapp,
                'order_date' => $orderDateYmd,
                'deadline' => $deadlineYmd,
                'pickup_time' => $draft['pickup_time'] ?? null,
                'status' => Order::STATUS_DRAFT,
                'order_summary' => $draft['order_summary'] ?? null,
                'created_at' => $createdAt,
                'source_created_at' => $createdAt,
                'tracking_token' => $trackingToken ?: Str::random(43),
                'items' => $items,
            ], Order::SOURCE_CHATBOT, true);

            if ($sessionId !== null && $sessionId !== '') {
                $this->linkChatRecords($sessionId, $order);
            }

            return $order;
        });

        return ['order' => $order, 'created' => true];
    }

    /**
     * @param  mixed  $rawItems
     * @return list<array<string, mixed>>
     */
    private function normalizeOrderItems(mixed $rawItems, bool $forceNullPrice = false): array
    {
        if (! is_array($rawItems)) {
            return [];
        }

        $items = [];
        foreach ($rawItems as $item) {
            if (! is_array($item)) {
                continue;
            }

            $sizeMode = (string) ($item['size_mode'] ?? OrderItem::SIZE_MODE_CHART);
            $sizes = is_array($item['sizes'] ?? null)
                ? $this->orderService->normalizeSizes($item['sizes'])
                : null;

            $unitPrice = null;
            if (! $forceNullPrice && isset($item['unit_price_estimate']) && is_numeric($item['unit_price_estimate'])) {
                $unitPrice = (float) $item['unit_price_estimate'];
            }

            $items[] = [
                'product_code' => strtoupper(trim((string) ($item['product_code'] ?? ''))),
                'material_code' => isset($item['material_code']) && $item['material_code'] !== ''
                    ? strtoupper(trim((string) $item['material_code']))
                    : null,
                'variant' => $item['variant'] ?? null,
                'color_name' => $item['color_name'] ?? null,
                'quantity' => max(1, (int) ($item['quantity'] ?? 1)),
                'size_mode' => $sizeMode,
                'sizes' => $sizeMode === OrderItem::SIZE_MODE_CHART ? $sizes : null,
                'custom_spec' => $sizeMode === OrderItem::SIZE_MODE_CUSTOM ? ($item['custom_spec'] ?? null) : null,
                'notes' => $item['notes'] ?? null,
                'unit_price_estimate' => $unitPrice,
            ];
        }

        return $items;
    }

    private function linkChatRecords(string $sessionId, Order $order): void
    {
        ChatLog::query()
            ->where('session_id', $sessionId)
            ->whereNull('order_id')
            ->update([
                'order_id' => $order->id,
                'draft_id' => $order->draft_id,
            ]);

        ChatSession::query()
            ->where('session_id', $sessionId)
            ->update(['order_id' => $order->id]);
    }

    private function resolveOrderDateYmd(string $orderCode, ?string $createdAt): string
    {
        if (is_string($createdAt) && $createdAt !== '') {
            try {
                // Keep the original timezone date from ISO string (e.g., +07:00 WIB)
                return CarbonImmutable::parse($createdAt)->format('Ymd');
            } catch (Throwable) {
                // fallback below
            }
        }

        if (preg_match('/^(?:DRF|ORD|99C)-(\d{8})-/', $orderCode, $matches) === 1) {
            return $matches[1];
        }

        return now('Asia/Jakarta')->format('Ymd');
    }

    private function resolveDeadlineYmd(mixed $deadline, string $fallbackYmd): string
    {
        if (is_string($deadline) && preg_match('/^\d{8}$/', $deadline) === 1) {
            return $deadline;
        }

        if (is_string($deadline) && $deadline !== '') {
            try {
                return CarbonImmutable::parse($deadline)->format('Ymd');
            } catch (Throwable) {
                // fallback below
            }
        }

        return $fallbackYmd;
    }
}
