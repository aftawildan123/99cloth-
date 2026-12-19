<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DatasetItem;
use App\Models\Order;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminAnalyticsController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $baseQuery = $this->applyFilters(DatasetItem::query(), $request);

        // Fetch lightweight columns for accurate unique-order & row-level aggregation
        $rows = (clone $baseQuery)->get([
            'origin',
            'order_code',
            'product_type',
            'produk_label',
            'quantity',
            'unit_price',
            'subtotal',
            'customer_name',
            'order_date',
            'down_payment',
            'total_payment',
            'order_year',
            'order_month',
            'durasi_pengerjaan',
            'status_ketepatan',
            'tipe_customer',
            'is_match',
        ]);

        // Group by unique order (origin + order_code) so order-level fields are never double-counted
        $uniqueOrders = [];
        $productStats = [];
        $mismatchCount = 0;
        $missingUnitPriceCount = 0;
        $totalPcs = 0;

        foreach ($rows as $row) {
            $qty = (int) $row->quantity;
            $totalPcs += $qty;

            if (! $row->is_match) {
                $mismatchCount++;
            }
            if ($row->unit_price === null) {
                $missingUnitPriceCount++;
            }

            $pKey = $row->product_type;
            if (! isset($productStats[$pKey])) {
                $productStats[$pKey] = [
                    'product_type' => $row->product_type,
                    'produk_label' => $row->produk_label,
                    'pcs' => 0,
                    'omzet' => 0,
                    'order_keys' => [],
                ];
            }
            $productStats[$pKey]['pcs'] += $qty;
            $productStats[$pKey]['omzet'] += (int) ($row->subtotal ?? 0);

            $orderKey = $row->origin.'|'.$row->order_code;
            $productStats[$pKey]['order_keys'][$orderKey] = true;

            if (! isset($uniqueOrders[$orderKey])) {
                $uniqueOrders[$orderKey] = [
                    'origin' => $row->origin,
                    'order_code' => $row->order_code,
                    'customer_name' => $row->customer_name,
                    'order_date' => $row->order_date?->format('Y-m-d') ?? '',
                    'tipe_customer' => $row->tipe_customer,
                    'order_year' => (int) $row->order_year,
                    'order_month' => (int) $row->order_month,
                    'total_payment' => (int) $row->total_payment,
                    'down_payment' => (int) $row->down_payment,
                    'durasi_pengerjaan' => (int) $row->durasi_pengerjaan,
                    'status_ketepatan' => $row->status_ketepatan,
                    'pcs' => 0,
                ];
            }
            $uniqueOrders[$orderKey]['pcs'] += $qty;
        }

        // Sertakan pesanan terbaru (aktif/draft/proses) secara realtime bila include_live=1 dan origin bukan 'historis'
        $originParam = (string) $request->query('origin', 'semua');
        if ($request->boolean('include_live') && $originParam !== DatasetItem::ORIGIN_HISTORIS) {
            $yearFilter = $request->query('year');
            $monthFilter = $request->query('month');
            $ketepatanFilter = is_string($request->query('ketepatan')) ? trim($request->query('ketepatan')) : '';
            $productFilter = is_string($request->query('product')) ? strtolower(trim($request->query('product'))) : '';
            $tipeFilter = is_string($request->query('tipe')) ? trim($request->query('tipe')) : '';

            $existingCodes = [];
            foreach ($uniqueOrders as $uo) {
                $existingCodes[$uo['order_code']] = true;
            }

            $liveOrders = Order::query()
                ->with(['items.product:id,code,name'])
                ->where('status', '!=', Order::STATUS_DIBATALKAN)
                ->get();

            foreach ($liveOrders as $ord) {
                if (isset($existingCodes[$ord->order_code])) {
                    continue;
                }

                $ordYear = (int) ($ord->order_date?->year ?? now('Asia/Jakarta')->year);
                $ordMonth = (int) ($ord->order_date?->month ?? now('Asia/Jakarta')->month);
                if ($yearFilter !== null && $yearFilter !== '' && is_numeric($yearFilter) && $ordYear !== (int) $yearFilter) {
                    continue;
                }
                if ($monthFilter !== null && $monthFilter !== '' && is_numeric($monthFilter) && $ordMonth !== (int) $monthFilter) {
                    continue;
                }

                $upperName = strtoupper(trim((string) $ord->customer_name));
                $tipe = str_starts_with($upperName, 'BEM') ? 'BEM' : (str_starts_with($upperName, 'HMP') ? 'HMP' : 'Lainnya');
                if ($tipeFilter !== '' && $tipe !== $tipeFilter) {
                    continue;
                }

                $liveKetepatan = ($ord->completion_date && $ord->deadline)
                    ? ($ord->completion_date->lte($ord->deadline) ? 'Tepat waktu' : 'Terlambat')
                    : null;
                if ($ketepatanFilter !== '' && $liveKetepatan !== $ketepatanFilter) {
                    continue;
                }

                $matchedItems = $ord->items->filter(function ($item) use ($productFilter): bool {
                    if ($productFilter === '') {
                        return true;
                    }

                    return strtolower((string) ($item->product?->code ?? '')) === $productFilter;
                });

                if ($matchedItems->isEmpty()) {
                    continue;
                }

                $orderKey = 'live|'.$ord->order_code;
                $orderPcs = 0;

                foreach ($matchedItems as $item) {
                    $qty = (int) $item->quantity;
                    $orderPcs += $qty;
                    $totalPcs += $qty;

                    $pCode = strtolower((string) ($item->product?->code ?? 'lainnya'));
                    $pLabel = (string) ($item->product?->name ?? $pCode);

                    if (! isset($productStats[$pCode])) {
                        $productStats[$pCode] = [
                            'product_type' => $pCode,
                            'produk_label' => $pLabel,
                            'pcs' => 0,
                            'omzet' => 0,
                            'order_keys' => [],
                        ];
                    }
                    $productStats[$pCode]['pcs'] += $qty;
                    $sub = $item->unit_price_estimate !== null ? (int) round($qty * (float) $item->unit_price_estimate) : 0;
                    $productStats[$pCode]['omzet'] += $sub;
                    $productStats[$pCode]['order_keys'][$orderKey] = true;
                }

                $durasi = ($ord->completion_date && $ord->order_date)
                    ? (int) $ord->order_date->diffInDays($ord->completion_date, false)
                    : null;
                $ketepatan = ($ord->completion_date && $ord->deadline)
                    ? ($ord->completion_date->lte($ord->deadline) ? 'Tepat waktu' : 'Terlambat')
                    : null;

                $uniqueOrders[$orderKey] = [
                    'origin' => 'aktif',
                    'order_code' => $ord->order_code,
                    'customer_name' => $ord->customer_name,
                    'order_date' => $ord->order_date?->format('Y-m-d') ?? '',
                    'tipe_customer' => $tipe,
                    'order_year' => $ordYear,
                    'order_month' => $ordMonth,
                    'total_payment' => (int) ($ord->total_payment ?? 0),
                    'down_payment' => (int) ($ord->down_payment ?? 0),
                    'durasi_pengerjaan' => $durasi,
                    'status_ketepatan' => $liveKetepatan,
                    'pcs' => $orderPcs,
                ];
            }
        }

        $totalOrders = count($uniqueOrders);
        $totalOmzet = 0;
        $totalDp = 0;
        $tepatWaktu = 0;
        $terlambat = 0;
        $durations = [];
        $byYear = [];
        $byMonth = [];
        $byTipe = [];
        $byCustomer = [];

        foreach ($uniqueOrders as $order) {
            $totalOmzet += $order['total_payment'];
            $totalDp += $order['down_payment'];

            if ($order['status_ketepatan'] === 'Tepat waktu') {
                $tepatWaktu++;
            } elseif ($order['status_ketepatan'] === 'Terlambat') {
                $terlambat++;
            }

            if ($order['durasi_pengerjaan'] !== null) {
                $durations[] = $order['durasi_pengerjaan'];
            }

            $y = $order['order_year'];
            if (! isset($byYear[$y])) {
                $byYear[$y] = ['year' => $y, 'orders' => 0, 'pcs' => 0, 'omzet' => 0];
            }
            $byYear[$y]['orders']++;
            $byYear[$y]['pcs'] += $order['pcs'];
            $byYear[$y]['omzet'] += $order['total_payment'];

            $ymKey = sprintf('%04d-%02d', $y, $order['order_month']);
            if (! isset($byMonth[$ymKey])) {
                $byMonth[$ymKey] = [
                    'year' => $y,
                    'month' => $order['order_month'],
                    'orders' => 0,
                    'pcs' => 0,
                    'omzet' => 0,
                ];
            }
            $byMonth[$ymKey]['orders']++;
            $byMonth[$ymKey]['pcs'] += $order['pcs'];
            $byMonth[$ymKey]['omzet'] += $order['total_payment'];

            $tipe = $order['tipe_customer'] ?: 'Lainnya';
            if (! isset($byTipe[$tipe])) {
                $byTipe[$tipe] = ['tipe' => $tipe, 'orders' => 0, 'pcs' => 0, 'omzet' => 0];
            }
            $byTipe[$tipe]['orders']++;
            $byTipe[$tipe]['pcs'] += $order['pcs'];
            $byTipe[$tipe]['omzet'] += $order['total_payment'];

            $cust = $order['customer_name'];
            if (! isset($byCustomer[$cust])) {
                $byCustomer[$cust] = [
                    'customer_name' => $cust,
                    'tipe_customer' => $tipe,
                    'orders' => 0,
                    'pcs' => 0,
                    'omzet' => 0,
                ];
            }
            $byCustomer[$cust]['orders']++;
            $byCustomer[$cust]['pcs'] += $order['pcs'];
            $byCustomer[$cust]['omzet'] += $order['total_payment'];
        }

        ksort($byYear);
        ksort($byMonth);

        $perProduk = array_values(array_map(fn (array $item): array => [
            'product_type' => $item['product_type'],
            'produk_label' => $item['produk_label'],
            'pcs' => $item['pcs'],
            'omzet' => $item['omzet'],
            'orders' => count($item['order_keys']),
        ], $productStats));
        usort($perProduk, fn (array $a, array $b): int => $b['pcs'] <=> $a['pcs']);

        $pelangganTeratas = array_values($byCustomer);
        usort($pelangganTeratas, fn (array $a, array $b): int => $b['omzet'] <=> $a['omzet']);
        $pelangganTeratas = array_slice($pelangganTeratas, 0, 10);

        $tipeList = array_values($byTipe);
        usort($tipeList, fn (array $a, array $b): int => $b['orders'] <=> $a['orders']);

        $durasiStats = $this->computeDurationStats($durations);

        $pesananTerlama = array_values(array_filter(
            $uniqueOrders,
            fn (array $o): bool => $o['durasi_pengerjaan'] !== null
        ));
        usort($pesananTerlama, fn (array $a, array $b): int => ($b['durasi_pengerjaan'] <=> $a['durasi_pengerjaan']) ?: strcmp($a['order_code'], $b['order_code']));
        $pesananTerlama = array_map(fn (array $o): array => [
            'order_code' => $o['order_code'],
            'customer_name' => $o['customer_name'],
            'order_date' => $o['order_date'],
            'durasi_pengerjaan' => $o['durasi_pengerjaan'],
            'status_ketepatan' => $o['status_ketepatan'],
        ], array_slice($pesananTerlama, 0, 10));

        $avgOrderValue = $totalOrders > 0 ? (int) round($totalOmzet / $totalOrders) : 0;

        // Available filter options from full dataset (filtered by origin only if specified)
        $originFilter = $request->query('origin', 'semua');
        $optionsQuery = DatasetItem::query();
        if (in_array($originFilter, [DatasetItem::ORIGIN_HISTORIS, DatasetItem::ORIGIN_AKTIF], true)) {
            $optionsQuery->where('origin', $originFilter);
        }

        $years = (clone $optionsQuery)->distinct()->orderBy('order_year')->pluck('order_year')->values();
        $products = (clone $optionsQuery)
            ->select('product_type', 'produk_label')
            ->distinct()
            ->orderBy('produk_label')
            ->get()
            ->values();

        return response()->json([
            'totals' => [
                'unique_orders' => $totalOrders,
                'total_pcs' => $totalPcs,
                'omzet' => $totalOmzet,
                'avg_order_value' => $avgOrderValue,
                'total_dp' => $totalDp,
            ],
            'per_bulan' => array_values($byMonth),
            'per_tahun' => array_values($byYear),
            'per_produk' => $perProduk,
            'ketepatan' => [
                'tepat_waktu' => $tepatWaktu,
                'terlambat' => $terlambat,
                'total_orders' => $tepatWaktu + $terlambat,
                'persen_tepat_waktu' => ($tepatWaktu + $terlambat) > 0 ? round(($tepatWaktu / ($tepatWaktu + $terlambat)) * 100, 1) : 0.0,
            ],
            'durasi' => $durasiStats,
            'pesanan_terlama' => $pesananTerlama,
            'tipe_customer' => $tipeList,
            'pelanggan_teratas' => $pelangganTeratas,
            'kualitas_data' => [
                'mismatch_count' => $mismatchCount,
                'missing_unit_price_count' => $missingUnitPriceCount,
            ],
            'filter_options' => [
                'years' => $years,
                'months' => range(1, 12),
                'products' => $products,
                'tipes' => ['BEM', 'HMP', 'Lainnya'],
                'ketepatan' => ['Tepat waktu', 'Terlambat'],
            ],
            'last_updated' => now()->toIso8601String(),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $query = $this->applyFilters(DatasetItem::query(), $request);

        $perPage = (int) $request->query('per_page', 20);
        $perPage = max(1, min($perPage, 100));

        $paginated = $query
            ->orderByDesc('order_date')
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json($paginated);
    }

    public function export(Request $request): StreamedResponse
    {
        $type = strtolower(trim((string) $request->query('type', 'dataset')));
        $anonymize = $request->boolean('anonymize');
        $origin = (string) $request->query('origin', 'semua');

        if ($type === 'orders') {
            return $this->streamOrdersCsv($request, $anonymize);
        }

        if ($type === 'items') {
            return $this->streamItemsCsv($request);
        }

        $filename = 'dataset-99cloth-'.$origin.'-'.now()->format('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($request, $anonymize): void {
            $output = fopen('php://output', 'wb');
            if ($output === false) {
                return;
            }

            // UTF-8 BOM + sep=; agar Excel otomatis memecah kolom dengan rapi
            fwrite($output, "\xEF\xBB\xBF");
            fwrite($output, "sep=;\r\n");

            fputcsv($output, [
                'origin',
                'item_id',
                'order_id',
                'product_type',
                'material',
                'variant',
                'size',
                'quantity',
                'unit_price',
                'subtotal',
                'produk_label',
                'customer_name',
                'pic_name',
                'order_date',
                'deadline',
                'completion_date',
                'status',
                'down_payment',
                'total_payment',
                'remaining_payment',
                'order_year',
                'order_month',
                'durasi_pengerjaan',
                'delay_days',
                'status_ketepatan',
                'tipe_customer',
                'items_total',
                'total_qty',
                'selisih',
                'is_match',
            ], ';');

            $query = $this->applyFilters(DatasetItem::query(), $request)
                ->orderBy('id');

            $anonIndexByOrder = [];
            $nextAnonIndex = 1;

            $query->chunk(500, function ($items) use ($output, $anonymize, &$anonIndexByOrder, &$nextAnonIndex): void {
                foreach ($items as $item) {
                    if ($anonymize) {
                        $key = $item->origin.'|'.$item->order_code;
                        if (! isset($anonIndexByOrder[$key])) {
                            $anonIndexByOrder[$key] = $nextAnonIndex++;
                        }
                        $anonNum = $anonIndexByOrder[$key];
                        $customerName = "Pelanggan #{$anonNum}";
                        $picName = "PIC #{$anonNum}";
                    } else {
                        $customerName = trim((string) preg_replace('/[\r\n]+/', ' ', (string) $item->customer_name));
                        $picName = trim((string) preg_replace('/[\r\n]+/', ' ', (string) ($item->pic_name ?? '')));
                    }

                    fputcsv($output, [
                        $item->origin,
                        $item->id,
                        $item->order_code,
                        $item->product_type,
                        $item->material,
                        $item->variant,
                        $item->size ?? '',
                        $item->quantity,
                        $item->unit_price ?? '',
                        $item->subtotal ?? '',
                        $item->produk_label,
                        $customerName,
                        $picName,
                        $item->order_date?->format('Y-m-d') ?? '',
                        $item->deadline?->format('Y-m-d') ?? '',
                        $item->completion_date?->format('Y-m-d') ?? '',
                        $item->status,
                        $item->down_payment,
                        $item->total_payment,
                        $item->remaining_payment,
                        $item->order_year,
                        $item->order_month,
                        $item->durasi_pengerjaan,
                        $item->delay_days,
                        $item->status_ketepatan,
                        $item->tipe_customer,
                        $item->items_total ?? '',
                        $item->total_qty,
                        $item->selisih ?? '',
                        $item->is_match ? 1 : 0,
                    ], ';');
                }
            });

            fclose($output);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Stream standard UTF-8 comma-delimited order_final.csv matching the DS Streamlit schema.
     */
    private function streamOrdersCsv(Request $request, bool $anonymize): StreamedResponse
    {
        return response()->streamDownload(function () use ($request, $anonymize): void {
            $output = fopen('php://output', 'wb');
            if ($output === false) {
                return;
            }

            fputcsv($output, [
                'order_id',
                'customer_name',
                'pic_name',
                'order_date',
                'deadline',
                'completion_date',
                'status',
                'down_payment',
                'total_payment',
                'remaining_payment',
                'order_year',
                'order_month',
                'durasi_pengerjaan',
                'delay_days',
                'status_ketepatan',
                'tipe_customer',
                'items_total',
                'total_qty',
                'selisih',
                'is_match',
            ]);

            $seenOrders = [];
            $anonNum = 1;

            $this->applyFilters(DatasetItem::query(), $request)
                ->orderBy('order_date')
                ->orderBy('order_code')
                ->orderBy('id')
                ->chunk(500, function ($items) use ($output, $anonymize, &$seenOrders, &$anonNum): void {
                    foreach ($items as $item) {
                        $key = $item->origin.'|'.$item->order_code;
                        if (isset($seenOrders[$key])) {
                            continue;
                        }
                        $seenOrders[$key] = true;

                        if ($anonymize) {
                            $customerName = "Pelanggan #{$anonNum}";
                            $picName = "PIC #{$anonNum}";
                            $anonNum++;
                        } else {
                            $customerName = trim((string) preg_replace('/[\r\n]+/', ' ', (string) $item->customer_name));
                            $picName = trim((string) preg_replace('/[\r\n]+/', ' ', (string) ($item->pic_name ?? '')));
                        }

                        fputcsv($output, [
                            $item->order_code,
                            $customerName,
                            $picName,
                            $item->order_date?->format('Y-m-d') ?? '',
                            $item->deadline?->format('Y-m-d') ?? '',
                            $item->completion_date?->format('Y-m-d') ?? '',
                            $item->status,
                            $item->down_payment,
                            $item->total_payment,
                            $item->remaining_payment,
                            $item->order_year,
                            $item->order_month,
                            $item->durasi_pengerjaan,
                            $item->delay_days,
                            $item->status_ketepatan,
                            $item->tipe_customer,
                            $item->items_total ?? '',
                            $item->total_qty,
                            $item->selisih ?? '',
                            $item->is_match ? 'True' : 'False',
                        ]);
                    }
                });

            fclose($output);
        }, 'order_final.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Stream standard UTF-8 comma-delimited order_item_final.csv matching the DS Streamlit schema.
     */
    private function streamItemsCsv(Request $request): StreamedResponse
    {
        return response()->streamDownload(function () use ($request): void {
            $output = fopen('php://output', 'wb');
            if ($output === false) {
                return;
            }

            fputcsv($output, [
                'item_id',
                'order_id',
                'product_type',
                'material',
                'variant',
                'size',
                'quantity',
                'unit_price',
                'subtotal',
                'produk_label',
            ]);

            $this->applyFilters(DatasetItem::query(), $request)
                ->orderBy('id')
                ->chunk(500, function ($items) use ($output): void {
                    foreach ($items as $item) {
                        fputcsv($output, [
                            $item->id,
                            $item->order_code,
                            $item->product_type,
                            $item->material,
                            $item->variant,
                            $item->size ?? '',
                            $item->quantity,
                            $item->unit_price ?? '',
                            $item->subtotal ?? '',
                            $item->produk_label,
                        ]);
                    }
                });

            fclose($output);
        }, 'order_item_final.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function applyFilters(Builder $query, Request $request): Builder
    {
        $origin = (string) $request->query('origin', 'semua');
        if (in_array($origin, [DatasetItem::ORIGIN_HISTORIS, DatasetItem::ORIGIN_AKTIF], true)) {
            $query->where('origin', $origin);
        }

        $year = $request->query('year');
        if ($year !== null && $year !== '' && is_numeric($year)) {
            $query->where('order_year', (int) $year);
        }

        $month = $request->query('month');
        if ($month !== null && $month !== '' && is_numeric($month)) {
            $query->where('order_month', (int) $month);
        }

        $product = $request->query('product');
        if (is_string($product) && trim($product) !== '') {
            $query->where('product_type', strtolower(trim($product)));
        }

        $tipe = $request->query('tipe');
        if (is_string($tipe) && trim($tipe) !== '') {
            $query->where('tipe_customer', trim($tipe));
        }

        $ketepatan = $request->query('ketepatan');
        if (is_string($ketepatan) && trim($ketepatan) !== '') {
            $query->where('status_ketepatan', trim($ketepatan));
        }

        $search = $request->query('search');
        if (is_string($search) && trim($search) !== '') {
            $term = '%'.trim($search).'%';
            $query->where(function (Builder $q) use ($term): void {
                $q->where('customer_name', 'like', $term)
                    ->orWhere('order_code', 'like', $term);
            });
        }

        $quality = $request->query('quality');
        if ($quality === 'mismatch') {
            $query->where('is_match', false);
        } elseif ($quality === 'missing_price') {
            $query->whereNull('unit_price');
        }

        return $query;
    }

    /**
     * @param  list<int>  $durations
     * @return array<string, mixed>
     */
    private function computeDurationStats(array $durations): array
    {
        $emptyBuckets = [
            ['bucket' => '<=23', 'label' => '≤ 23 hari', 'count' => 0],
            ['bucket' => '24-30', 'label' => '24–30 hari', 'count' => 0],
            ['bucket' => '31-45', 'label' => '31–45 hari', 'count' => 0],
            ['bucket' => '46-60', 'label' => '46–60 hari', 'count' => 0],
            ['bucket' => '61-80', 'label' => '61–80 hari', 'count' => 0],
            ['bucket' => '81-100', 'label' => '81–100 hari', 'count' => 0],
            ['bucket' => '>100', 'label' => '> 100 hari', 'count' => 0],
        ];

        $count = count($durations);
        if ($count === 0) {
            return [
                'rata_rata' => 0.0,
                'median' => 0.0,
                'min' => 0,
                'maks' => 0,
                'distribusi' => $emptyBuckets,
            ];
        }

        sort($durations);
        $avg = round(array_sum($durations) / $count, 1);
        $mid = intdiv($count, 2);
        $median = $count % 2 === 1
            ? (float) $durations[$mid]
            : round(($durations[$mid - 1] + $durations[$mid]) / 2, 1);
        $min = min($durations);
        $maks = max($durations);

        $buckets = [];
        foreach ($emptyBuckets as $b) {
            $buckets[$b['bucket']] = $b;
        }

        foreach ($durations as $d) {
            if ($d <= 23) {
                $buckets['<=23']['count']++;
            } elseif ($d <= 30) {
                $buckets['24-30']['count']++;
            } elseif ($d <= 45) {
                $buckets['31-45']['count']++;
            } elseif ($d <= 60) {
                $buckets['46-60']['count']++;
            } elseif ($d <= 80) {
                $buckets['61-80']['count']++;
            } elseif ($d <= 100) {
                $buckets['81-100']['count']++;
            } else {
                $buckets['>100']['count']++;
            }
        }

        return [
            'rata_rata' => $avg,
            'median' => $median,
            'min' => $min,
            'maks' => $maks,
            'distribusi' => array_values($buckets),
        ];
    }
}
