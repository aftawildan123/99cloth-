<?php

namespace App\Console\Commands;

use App\Models\DatasetItem;
use App\Models\Order;
use App\Services\DatasetBuilder;
use Illuminate\Console\Command;

class RebuildAktifDataset extends Command
{
    protected $signature = 'dataset:rebuild-aktif';

    protected $description = 'Membangun ulang seluruh baris dataset aktif dari pesanan berstatus selesai.';

    public function handle(DatasetBuilder $builder): int
    {
        DatasetItem::query()->where('origin', DatasetItem::ORIGIN_AKTIF)->delete();

        $orderCount = 0;

        Order::query()
            ->where('status', Order::STATUS_SELESAI)
            ->with(['items.product', 'items.material', 'items.sizes'])
            ->chunkById(100, function ($orders) use ($builder, &$orderCount): void {
                foreach ($orders as $order) {
                    $builder->syncOrder($order);
                    $orderCount++;
                }
            });

        $rowCount = DatasetItem::query()->where('origin', DatasetItem::ORIGIN_AKTIF)->count();

        $this->info("Rebuild dataset aktif selesai. Pesanan diproses: {$orderCount}, baris aktif: {$rowCount}.");

        return self::SUCCESS;
    }
}
