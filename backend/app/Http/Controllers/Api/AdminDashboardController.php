<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\DatasetItem;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminDashboardController extends Controller
{
    /** @var list<string> */
    private const ACTIVE_STATUSES = [
        Order::STATUS_KONSULTASI,
        Order::STATUS_MENUNGGU_DP,
        Order::STATUS_DESAIN,
        Order::STATUS_VALIDASI_DESAIN,
        Order::STATUS_PRODUKSI,
        Order::STATUS_MENUNGGU_PELUNASAN,
    ];

    public function badges(): JsonResponse
    {
        return response()->json([
            'draft_orders' => Order::query()->where('status', Order::STATUS_DRAFT)->count(),
            'unread_messages' => ContactMessage::query()->where('is_read', false)->count(),
        ]);
    }

    public function dashboard(Request $request): JsonResponse
    {
        $now = now('Asia/Jakarta');
        $year = $request->filled('year') && is_numeric($request->query('year'))
            ? (int) $request->query('year')
            : (int) $now->year;
        $month = $request->filled('month') && is_numeric($request->query('month'))
            ? max(1, min(12, (int) $request->query('month')))
            : null;

        $allOrders = Order::query()
            ->with(['items.product:id,code,name', 'items.sizes'])
            ->orderByDesc('id')
            ->get();

        $availableYears = $allOrders
            ->map(fn (Order $o) => $o->order_date?->year)
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        if (! in_array($year, $availableYears, true)) {
            $availableYears[] = $year;
            sort($availableYears);
        }

        // Orders in selected year (and optional month)
        $yearOrders = $allOrders->filter(fn (Order $o) => $o->order_date?->year === $year);
        $filteredOrders = $month !== null
            ? $yearOrders->filter(fn (Order $o) => $o->order_date?->month === $month)
            : $yearOrders;

        // Card 1: Total Pesanan (+ comparison vs previous month)
        $targetMonth = $month ?? (int) $now->month;
        $currentMonthStart = CarbonImmutable::create($year, $targetMonth, 1);
        $prevMonthStart = $currentMonthStart->subMonth();

        $thisMonthCount = $allOrders->filter(
            fn (Order $o) => $o->order_date?->year === $currentMonthStart->year
                && $o->order_date?->month === $currentMonthStart->month
        )->count();
        $prevMonthCount = $allOrders->filter(
            fn (Order $o) => $o->order_date?->year === $prevMonthStart->year
                && $o->order_date?->month === $prevMonthStart->month
        )->count();

        $growthPercent = $prevMonthCount > 0
            ? round((($thisMonthCount - $prevMonthCount) / $prevMonthCount) * 100, 1)
            : ($thisMonthCount > 0 ? 100.0 : 0.0);

        // Card 2: Pesanan Aktif (Konsultasi..Menunggu Pelunasan)
        $activeOrders = $filteredOrders->filter(fn (Order $o) => in_array($o->status, self::ACTIVE_STATUSES, true));
        $activePcs = $activeOrders->sum(fn (Order $o) => $o->items->sum('quantity'));

        // Card 3: Draf Menunggu (chatbot drafts or overall drafts needing review)
        $draftOrdersCount = $filteredOrders->filter(fn (Order $o) => $o->status === Order::STATUS_DRAFT)->count();
        $chatbotDraftsCount = $filteredOrders->filter(
            fn (Order $o) => $o->status === Order::STATUS_DRAFT && $o->source === Order::SOURCE_CHATBOT
        )->count();

        // Card 4: Selesai Bulan Ini + % tepat waktu
        $completedThisMonth = $allOrders->filter(
            fn (Order $o) => $o->status === Order::STATUS_SELESAI
                && $o->completion_date?->year === $currentMonthStart->year
                && $o->completion_date?->month === $currentMonthStart->month
        );
        $completedOnTime = $completedThisMonth->filter(
            fn (Order $o) => $o->deadline !== null && $o->completion_date !== null && $o->completion_date->lte($o->deadline)
        )->count();
        $completedThisMonthCount = $completedThisMonth->count();
        $onTimeMonthPercent = $completedThisMonthCount > 0
            ? round(($completedOnTime / $completedThisMonthCount) * 100, 1)
            : 0.0;

        // Chart 1: Pesanan menurut status (semua 9 status termasuk 0)
        $statusCounts = $filteredOrders->countBy('status');
        $byStatus = array_map(fn (string $st): array => [
            'status' => $st,
            'label' => Order::STATUS_LABELS[$st] ?? $st,
            'count' => (int) ($statusCounts[$st] ?? 0),
        ], Order::STATUSES);

        // Chart 2: Pesanan per jenis produk (dalam filter terpilih)
        $productStats = [];
        // Chart 7: Sebaran jumlah per ukuran
        $sizeStats = [];
        // Chart 8: Rata-rata durasi pengerjaan per produk (per unique order)
        $productDurations = [];

        foreach ($filteredOrders as $order) {
            $orderDuration = ($order->status === Order::STATUS_SELESAI && $order->order_date && $order->completion_date)
                ? (int) $order->order_date->diffInDays($order->completion_date, false)
                : null;

            $seenProductsInOrder = [];
            foreach ($order->items as $item) {
                $pCode = $item->product?->code ?? 'LAINNYA';
                $pName = $item->product?->name ?? $pCode;
                if (! isset($productStats[$pCode])) {
                    $productStats[$pCode] = [
                        'product_code' => $pCode,
                        'product_name' => $pName,
                        'orders' => 0,
                        'pcs' => 0,
                    ];
                }
                if (! isset($seenProductsInOrder[$pCode])) {
                    $productStats[$pCode]['orders']++;
                    $seenProductsInOrder[$pCode] = true;

                    if ($orderDuration !== null) {
                        $productDurations[$pCode]['name'] = $pName;
                        $productDurations[$pCode]['durations'][] = $orderDuration;
                    }
                }
                $productStats[$pCode]['pcs'] += (int) $item->quantity;

                foreach ($item->sizes as $sz) {
                    $sc = $sz->size_code;
                    $sizeStats[$sc] = ($sizeStats[$sc] ?? 0) + (int) $sz->quantity;
                }
            }
        }

        $byProduct = array_values($productStats);
        usort($byProduct, fn (array $a, array $b): int => $b['pcs'] <=> $a['pcs']);

        $sizeDistribution = [];
        foreach ($sizeStats as $sizeCode => $qty) {
            $sizeDistribution[] = ['size_code' => $sizeCode, 'pcs' => $qty];
        }

        $avgDurationByProduct = [];
        foreach ($productDurations as $pCode => $info) {
            $durs = $info['durations'];
            $avgDurationByProduct[] = [
                'product_code' => $pCode,
                'product_name' => $info['name'],
                'avg_days' => round(array_sum($durs) / count($durs), 1),
                'orders' => count($durs),
            ];
        }
        usort($avgDurationByProduct, fn (array $a, array $b): int => $b['avg_days'] <=> $a['avg_days']);

        // Chart 3 & 5: Tren pesanan & pendapatan per bulan (per unique order, exclude null total_payment from revenue)
        $monthlyTrend = [];
        for ($m = 1; $m <= 12; $m++) {
            $mOrders = $yearOrders->filter(fn (Order $o) => $o->order_date?->month === $m);
            $mRevenue = $mOrders
                ->filter(fn (Order $o) => $o->total_payment !== null)
                ->sum(fn (Order $o) => (int) $o->total_payment);

            $monthlyTrend[] = [
                'month' => $m,
                'orders' => $mOrders->count(),
                'revenue' => (int) $mRevenue,
                'revenue_millions' => round($mRevenue / 1_000_000, 2),
            ];
        }

        // Chart 4: Tepat waktu vs Terlambat (selesai dengan completion_date & deadline)
        $completedFiltered = $filteredOrders->filter(
            fn (Order $o) => $o->status === Order::STATUS_SELESAI && $o->completion_date !== null && $o->deadline !== null
        );
        $onTimeCount = $completedFiltered->filter(fn (Order $o) => $o->completion_date->lte($o->deadline))->count();
        $lateCount = $completedFiltered->count() - $onTimeCount;

        // Chart 6: Pesanan per tipe pemesan (BEM / HMP / Lainnya)
        $typeBuckets = ['BEM' => 0, 'HMP' => 0, 'Lainnya' => 0];
        foreach ($filteredOrders as $o) {
            $upper = strtoupper(trim((string) $o->customer_name));
            if (str_starts_with($upper, 'BEM')) {
                $typeBuckets['BEM']++;
            } elseif (str_starts_with($upper, 'HMP')) {
                $typeBuckets['HMP']++;
            } else {
                $typeBuckets['Lainnya']++;
            }
        }
        $byCustomerType = array_map(fn (string $t, int $c): array => [
            'tipe' => $t,
            'orders' => $c,
        ], array_keys($typeBuckets), array_values($typeBuckets));

        // Recent orders (5 terbaru)
        $recentOrders = $allOrders->take(5)->map(function (Order $o): array {
            $summary = $o->items->map(fn ($it) => ($it->product?->name ?? $it->product?->code ?? 'Item')." x{$it->quantity}")->implode(', ');

            return [
                'id' => $o->id,
                'order_code' => $o->order_code,
                'customer_name' => $o->customer_name,
                'product_summary' => $summary ?: '—',
                'status' => $o->status,
                'status_label' => Order::STATUS_LABELS[$o->status] ?? $o->status,
                'deadline' => $o->deadline?->format('Y-m-d'),
                'source' => $o->source,
            ];
        })->values();

        $historisOrdersCount = DatasetItem::query()
            ->where('origin', DatasetItem::ORIGIN_HISTORIS)
            ->distinct('order_code')
            ->count('order_code');

        return response()->json([
            'filters' => [
                'year' => $year,
                'month' => $month,
                'available_years' => $availableYears,
            ],
            'cards' => [
                'total_orders' => $filteredOrders->count(),
                'all_system_orders' => $allOrders->count(),
                'historis_orders' => $historisOrdersCount,
                'combined_total_orders' => $historisOrdersCount + $allOrders->count(),
                'growth_percent' => $growthPercent,
                'active_orders' => $activeOrders->count(),
                'active_pcs' => (int) $activePcs,
                'draft_orders' => $draftOrdersCount,
                'chatbot_drafts' => $chatbotDraftsCount,
                'completed_this_month' => $completedThisMonthCount,
                'on_time_percent' => $onTimeMonthPercent,
            ],
            'charts' => [
                'by_status' => $byStatus,
                'by_product' => $byProduct,
                'monthly_trend' => $monthlyTrend,
                'year_has_data' => $yearOrders->isNotEmpty(),
                'timeliness' => [
                    'tepat_waktu' => $onTimeCount,
                    'terlambat' => $lateCount,
                ],
                'by_customer_type' => $byCustomerType,
                'size_distribution' => $sizeDistribution,
                'avg_duration_by_product' => $avgDurationByProduct,
            ],
            'recent_orders' => $recentOrders,
        ]);
    }
}
