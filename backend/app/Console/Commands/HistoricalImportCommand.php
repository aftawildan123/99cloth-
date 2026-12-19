<?php

namespace App\Console\Commands;

use App\Services\HistoricalDatasetImporter;
use Illuminate\Console\Command;
use Throwable;

class HistoricalImportCommand extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'historical:import {--path= : Path opsional ke file historical_orders.json}';

    /**
     * The console command description.
     */
    protected $description = 'Impor dataset historis 99 Cloth (236 pesanan) ke database MySQL';

    public function handle(HistoricalDatasetImporter $importer): int
    {
        try {
            $result = $importer->import($this->option('path'));
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $this->info("Impor historis selesai. Diimpor: {$result['imported']}, Dilewati (sudah ada): {$result['skipped']}.");

        return self::SUCCESS;
    }
}
