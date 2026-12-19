<?php

namespace App\Console\Commands;

use App\Services\ChatbotImporterService;
use Illuminate\Console\Command;
use Throwable;

class ChatbotSyncCommand extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'chatbot:sync {--path= : Path opsional ke file SQLite orders.sqlite3 milik chatbot}';

    /**
     * The console command description.
     */
    protected $description = 'Sinkronisasi pesanan draf dari SQLite chatbot FastAPI ke database MySQL Laravel';

    public function handle(ChatbotImporterService $importer): int
    {
        try {
            $result = $importer->syncFromSqlite($this->option('path'));
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $this->info("Sinkronisasi selesai. Diimpor: {$result['imported']}, Dilewati (sudah ada): {$result['skipped']}.");

        foreach ($result['errors'] as $error) {
            $this->warn("Gagal impor -> {$error}");
        }

        return $result['errors'] === [] ? self::SUCCESS : self::FAILURE;
    }
}
