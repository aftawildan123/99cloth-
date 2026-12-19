<?php

namespace App\Console\Commands;

use App\Models\DatasetItem;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ImportHistorisDataset extends Command
{
    protected $signature = 'dataset:import-historis {path? : Path ke file CSV dataset_final}';

    protected $description = 'Impor dataset historis dari file CSV ke tabel dataset_items secara idempoten.';

    /** @var list<string> */
    private const REQUIRED_HEADERS = [
        'order_id',
        'product_type',
        'produk_label',
        'material',
        'variant',
        'size',
        'quantity',
        'unit_price',
        'subtotal',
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
    ];

    public function handle(): int
    {
        $path = $this->argument('path') ?: config('dataset.historis_csv_path');

        if (! is_string($path) || ! is_file($path) || ! is_readable($path)) {
            $this->error("File CSV tidak ditemukan atau tidak dapat dibaca: {$path}");

            return self::FAILURE;
        }

        $handle = fopen($path, 'rb');
        if ($handle === false) {
            $this->error("Gagal membuka file CSV: {$path}");

            return self::FAILURE;
        }

        try {
            $rawHeaders = fgetcsv($handle);
            if ($rawHeaders === false || $rawHeaders === []) {
                $this->error('Header CSV kosong atau tidak valid.');

                return self::FAILURE;
            }

            // Strip UTF-8 BOM on first column if present.
            $rawHeaders[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) $rawHeaders[0]) ?? (string) $rawHeaders[0];
            $headers = array_map(fn ($h) => trim((string) $h), $rawHeaders);

            $missing = array_values(array_diff(self::REQUIRED_HEADERS, $headers));
            if ($missing !== []) {
                $this->error('Header CSV tidak lengkap. Kolom yang hilang: '.implode(', ', $missing));

                return self::FAILURE;
            }

            $rowsToInsert = [];
            $skippedReasons = [];
            $lineNumber = 1;
            $now = now();

            while (($rawRow = fgetcsv($handle)) !== false) {
                $lineNumber++;
                if ($rawRow === [null] || $rawRow === []) {
                    continue;
                }

                if (count($rawRow) < count($headers)) {
                    $skippedReasons[] = "Baris {$lineNumber}: jumlah kolom kurang dari header.";
                    continue;
                }

                $assoc = [];
                foreach ($headers as $idx => $col) {
                    $assoc[$col] = isset($rawRow[$idx]) ? trim((string) $rawRow[$idx]) : '';
                }

                $orderCode = $assoc['order_id'];
                $productType = $assoc['product_type'];
                $customerName = $assoc['customer_name'];
                $quantity = is_numeric($assoc['quantity']) ? (int) $assoc['quantity'] : 0;

                if ($orderCode === '' || $productType === '' || $customerName === '' || $quantity <= 0) {
                    $skippedReasons[] = "Baris {$lineNumber}: order_id, product_type, customer_name, atau quantity tidak valid.";
                    continue;
                }

                $orderDate = $this->parseDate($assoc['order_date']);
                $deadline = $this->parseDate($assoc['deadline']);
                $completionDate = $this->parseDate($assoc['completion_date']);

                if ($orderDate === null || $deadline === null || $completionDate === null) {
                    $skippedReasons[] = "Baris {$lineNumber}: format tanggal tidak valid ({$assoc['order_date']} / {$assoc['deadline']} / {$assoc['completion_date']}).";
                    continue;
                }

                $rowsToInsert[] = [
                    'origin' => DatasetItem::ORIGIN_HISTORIS,
                    'order_code' => substr($orderCode, 0, 40),
                    'product_type' => substr(strtolower($productType), 0, 30),
                    'produk_label' => substr($assoc['produk_label'] !== '' ? $assoc['produk_label'] : $productType, 0, 60),
                    'material' => substr($assoc['material'] !== '' ? $assoc['material'] : '-', 0, 40),
                    'variant' => substr($assoc['variant'] !== '' ? $assoc['variant'] : 'reguler', 0, 30),
                    'size' => $assoc['size'] !== '' ? substr($assoc['size'], 0, 10) : null,
                    'quantity' => $quantity,
                    'unit_price' => $this->nullableInt($assoc['unit_price']),
                    'subtotal' => $this->nullableInt($assoc['subtotal']),
                    'customer_name' => substr($customerName, 0, 150),
                    'pic_name' => $assoc['pic_name'] !== '' ? substr($assoc['pic_name'], 0, 100) : null,
                    'order_date' => $orderDate,
                    'deadline' => $deadline,
                    'completion_date' => $completionDate,
                    'status' => substr($assoc['status'] !== '' ? $assoc['status'] : 'selesai', 0, 20),
                    'down_payment' => (int) ($this->nullableInt($assoc['down_payment']) ?? 0),
                    'total_payment' => (int) ($this->nullableInt($assoc['total_payment']) ?? 0),
                    'remaining_payment' => (int) ($this->nullableInt($assoc['remaining_payment']) ?? 0),
                    'order_year' => is_numeric($assoc['order_year']) ? (int) $assoc['order_year'] : (int) substr($orderDate, 0, 4),
                    'order_month' => is_numeric($assoc['order_month']) ? (int) $assoc['order_month'] : (int) substr($orderDate, 5, 2),
                    'durasi_pengerjaan' => is_numeric($assoc['durasi_pengerjaan']) ? (int) $assoc['durasi_pengerjaan'] : 0,
                    'delay_days' => is_numeric($assoc['delay_days']) ? (int) $assoc['delay_days'] : 0,
                    'status_ketepatan' => substr($assoc['status_ketepatan'] !== '' ? $assoc['status_ketepatan'] : 'Tepat waktu', 0, 15),
                    'tipe_customer' => substr($assoc['tipe_customer'] !== '' ? $assoc['tipe_customer'] : 'Lainnya', 0, 10),
                    'items_total' => $this->nullableInt($assoc['items_total']),
                    'total_qty' => (int) ($this->nullableInt($assoc['total_qty']) ?? $quantity),
                    'selisih' => $this->nullableInt($assoc['selisih']),
                    'is_match' => in_array(strtolower($assoc['is_match']), ['1', 'true', 'yes'], true),
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        } finally {
            fclose($handle);
        }

        DB::transaction(function () use ($rowsToInsert): void {
            DatasetItem::query()->where('origin', DatasetItem::ORIGIN_HISTORIS)->delete();

            foreach (array_chunk($rowsToInsert, 500) as $chunk) {
                DatasetItem::query()->insert($chunk);
            }
        });

        $importedCount = count($rowsToInsert);
        $skippedCount = count($skippedReasons);

        $this->info("Impor dataset historis selesai.");
        $this->line("Jumlah masuk   : {$importedCount}");
        $this->line("Jumlah dilewati: {$skippedCount}");

        if ($skippedReasons !== []) {
            $this->warn('Alasan baris dilewati (maks 10 ditampilkan):');
            foreach (array_slice($skippedReasons, 0, 10) as $reason) {
                $this->line(" - {$reason}");
            }
        }

        return self::SUCCESS;
    }

    private function nullableInt(string $value): ?int
    {
        if ($value === '' || strtolower($value) === 'null') {
            return null;
        }

        return is_numeric($value) ? (int) round((float) $value) : null;
    }

    private function parseDate(string $value): ?string
    {
        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }

        // Excel serial date number (e.g. 43837)
        if (is_numeric($trimmed) && (float) $trimmed >= 25569) {
            $unix = (int) round(((float) $trimmed - 25569) * 86400);

            return gmdate('Y-m-d', $unix);
        }

        foreach (['Y-m-d', 'd/m/Y', 'm/d/Y', 'Y/m/d'] as $format) {
            try {
                $parsed = Carbon::createFromFormat($format, $trimmed);
                if ($parsed !== false) {
                    return $parsed->format('Y-m-d');
                }
            } catch (\Throwable) {
                // try next format
            }
        }

        try {
            return Carbon::parse($trimmed)->format('Y-m-d');
        } catch (\Throwable) {
            return null;
        }
    }
}
