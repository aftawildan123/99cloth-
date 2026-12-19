<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Provides summary analytics and reporting endpoints for the admin dashboard.
 */
class ReportController extends Controller
{
    /**
     * Return order & revenue summary grouped by status, product, source, and month.
     */
    public function summary(Request $request): JsonResponse
    {
        $startDate = $this->parseDateFilter($request->query('start_date'));
        $endDate = $this->parseDateFilter($request->query('end_date'));
        $status = trim((string) $request->query('status', ''));
        $source = trim((string) $request->query('source', ''));

        $baseQuery = Order::query()
            ->when($startDate !== null, fn ($q) => $q->whereDate('order_date', '>=', $startDate))
            ->when($endDate !== null, fn ($q) => $q->whereDate('order_date', '<=', $endDate))
            ->when($status !== '', fn ($q) => $q->where('status', $status))
            ->when($source !== '', fn ($q) => $q->where('source', $source));

        $totalsRow = (clone $baseQuery)
            ->selectRaw('COUNT(*) as total_orders, COALESCE(SUM(total_payment), 0) as total_revenue, COALESCE(SUM(down_payment), 0) as total_down_payment')
            ->first();

        $totalQuantity = (int) DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->when($startDate !== null, fn ($q) => $q->whereDate('orders.order_date', '>=', $startDate))
            ->when($endDate !== null, fn ($q) => $q->whereDate('orders.order_date', '<=', $endDate))
            ->when($status !== '', fn ($q) => $q->where('orders.status', $status))
            ->when($source !== '', fn ($q) => $q->where('orders.source', $source))
            ->sum('order_items.quantity');

        $byStatus = (clone $baseQuery)
            ->selectRaw('status, COUNT(*) as orders_count')
            ->groupBy('status')
            ->get()
            ->map(fn ($row): array => [
                'status' => $row->status,
                'status_label' => Order::STATUS_LABELS[$row->status] ?? $row->status,
                'orders_count' => (int) $row->orders_count,
            ])
            ->values();

        $byProduct = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->when($startDate !== null, fn ($q) => $q->whereDate('orders.order_date', '>=', $startDate))
            ->when($endDate !== null, fn ($q) => $q->whereDate('orders.order_date', '<=', $endDate))
            ->when($status !== '', fn ($q) => $q->where('orders.status', $status))
            ->when($source !== '', fn ($q) => $q->where('orders.source', $source))
            ->selectRaw('products.code as product_code, products.name as product_name, COUNT(DISTINCT orders.id) as orders_count, COALESCE(SUM(order_items.quantity), 0) as total_quantity, COALESCE(SUM(order_items.quantity * COALESCE(order_items.unit_price_estimate, 0)), 0) as total_revenue')
            ->groupBy('products.id', 'products.code', 'products.name')
            ->orderByDesc('total_quantity')
            ->get()
            ->map(fn ($row): array => [
                'product_code' => $row->product_code,
                'product_name' => $row->product_name,
                'orders_count' => (int) $row->orders_count,
                'total_quantity' => (int) $row->total_quantity,
                'total_revenue' => (float) $row->total_revenue,
            ])
            ->values();

        $bySource = (clone $baseQuery)
            ->selectRaw('source, COUNT(*) as orders_count')
            ->groupBy('source')
            ->get()
            ->map(fn ($row): array => [
                'source' => $row->source,
                'orders_count' => (int) $row->orders_count,
            ])
            ->values();

        $driver = DB::connection()->getDriverName();
        $monthExpr = $driver === 'sqlite'
            ? "strftime('%Y-%m', order_date)"
            : "DATE_FORMAT(order_date, '%Y-%m')";

        $monthlyTrend = (clone $baseQuery)
            ->selectRaw("{$monthExpr} as month, COUNT(*) as orders_count, COALESCE(SUM(total_payment), 0) as total_revenue")
            ->groupBy('month')
            ->orderBy('month')
            ->get()
            ->map(fn ($row): array => [
                'month' => $row->month,
                'orders_count' => (int) $row->orders_count,
                'total_revenue' => (float) $row->total_revenue,
            ])
            ->values();

        return response()->json([
            'totals' => [
                'total_orders' => (int) ($totalsRow->total_orders ?? 0),
                'total_quantity' => $totalQuantity,
                'total_revenue' => (float) ($totalsRow->total_revenue ?? 0),
                'total_down_payment' => (float) ($totalsRow->total_down_payment ?? 0),
            ],
            'by_status' => $byStatus,
            'by_product' => $byProduct,
            'by_source' => $bySource,
            'monthly_trend' => $monthlyTrend,
        ]);
    }

    /**
     * Stream filtered orders as a UTF-8 CSV download.
     */
    public function export(Request $request): StreamedResponse
    {
        $startDate = $this->parseDateFilter($request->query('date_from', $request->query('start_date')));
        $endDate = $this->parseDateFilter($request->query('date_to', $request->query('end_date')));
        $status = trim((string) $request->query('status', ''));
        $source = trim((string) $request->query('source', ''));
        $product = strtoupper(trim((string) $request->query('product', '')));
        $search = trim((string) $request->query('search', $request->query('q', '')));

        $filename = 'laporan-pesanan-99cloth-'.now()->format('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($startDate, $endDate, $status, $source, $product, $search): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            // UTF-8 BOM + deklarasi pemisah ";" agar Microsoft Excel (Indonesia & Internasional)
            // otomatis memecah setiap kolom dengan rapi tanpa menumpuk di Kolom A.
            fwrite($handle, "\xEF\xBB\xBF");
            fwrite($handle, "sep=;\r\n");

            fputcsv($handle, [
                'order_code',
                'source',
                'customer_name',
                'customer_whatsapp',
                'pic_name',
                'order_date',
                'deadline',
                'completion_date',
                'status',
                'down_payment',
                'total_payment',
                'total_quantity',
                'items_summary',
            ], ';');

            Order::query()
                ->with(['items.product:id,code,name', 'items.material:id,code,name', 'items.sizes'])
                ->when($startDate !== null, fn ($q) => $q->whereDate('order_date', '>=', $startDate))
                ->when($endDate !== null, fn ($q) => $q->whereDate('order_date', '<=', $endDate))
                ->when($status !== '', fn ($q) => $q->where('status', $status))
                ->when($source !== '', fn ($q) => $q->where('source', $source))
                ->when($product !== '', fn ($q) => $q->whereHas('items.product', fn ($pq) => $pq->where('code', $product)))
                ->when($search !== '', function ($q) use ($search): void {
                    $q->where(function ($builder) use ($search): void {
                        $builder->where('order_code', 'like', "%{$search}%")
                            ->orWhere('customer_name', 'like', "%{$search}%")
                            ->orWhere('customer_contact', 'like', "%{$search}%");
                    });
                })
                ->orderBy('order_date')
                ->orderBy('id')
                ->chunk(200, function ($orders) use ($handle): void {
                    $cleanCell = static fn (?string $val): string => trim((string) preg_replace('/[\r\n]+/', ' ', (string) $val));

                    foreach ($orders as $order) {
                        $totalQty = $order->items->sum('quantity');
                        $itemsSummary = $order->items->map(function ($item) use ($cleanCell): string {
                            $label = $cleanCell($item->product?->name ?: ($item->product?->code ?? '-'));
                            if ($item->material) {
                                $label .= ' ('.$cleanCell($item->material->name ?: $item->material->code).')';
                            }

                            return "{$label} x{$item->quantity}";
                        })->implode(' | ');

                        $contactRaw = $cleanCell($order->customer_whatsapp ?: $order->customer_contact);
                        $contactFormatted = $contactRaw !== '' && preg_match('/^\+?\d{8,}$/', $contactRaw) === 1
                            ? "'{$contactRaw}"
                            : $contactRaw;

                        fputcsv($handle, [
                            $cleanCell($order->order_code),
                            strtoupper($cleanCell($order->source)),
                            $cleanCell($order->customer_name),
                            $contactFormatted,
                            $cleanCell($order->pic_name),
                            $order->order_date?->format('Y-m-d') ?? '',
                            $order->deadline?->format('Y-m-d') ?? '',
                            $order->completion_date?->format('Y-m-d') ?? '',
                            Order::STATUS_LABELS[$order->status] ?? $order->status,
                            $order->down_payment !== null ? (string) $order->down_payment : '',
                            $order->total_payment !== null ? (string) $order->total_payment : '',
                            $totalQty,
                            $itemsSummary,
                        ], ';');
                    }
                });

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function parseDateFilter(mixed $value): ?string
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        $trimmed = trim($value);
        if (preg_match('/^\d{8}$/', $trimmed) === 1) {
            return CarbonImmutable::createFromFormat('!Ymd', $trimmed)->toDateString();
        }

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $trimmed) === 1) {
            return $trimmed;
        }

        return null;
    }
}
