<?php

namespace Tests\Feature;

use App\Models\DatasetItem;
use App\Models\Order;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DatasetAndAnalyticsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
    }

    public function test_import_historis_is_idempotent_and_imports_1180_rows(): void
    {
        $this->artisan('dataset:import-historis')
            ->assertExitCode(0);

        $this->assertSame(1180, DatasetItem::query()->where('origin', 'historis')->count());

        // Running a second time must remain 1,180 rows (idempotent)
        $this->artisan('dataset:import-historis')
            ->assertExitCode(0);

        $this->assertSame(1180, DatasetItem::query()->where('origin', 'historis')->count());
    }

    public function test_sync_adds_active_rows_when_order_becomes_selesai_and_does_not_double_count_omzet(): void
    {
        Sanctum::actingAs(User::factory()->create());

        // Create an order in menunggu_pelunasan with 2 sizes (total 10 pcs, total_payment 700_000)
        $create = $this->postJson('/api/orders', [
            'customer_name' => 'BEM Fasilkom',
            'customer_contact' => '081234567890',
            'pic_name' => 'Andi',
            'order_date' => '20261101',
            'deadline' => '20261120',
            'status' => Order::STATUS_MENUNGGU_PELUNASAN,
            'down_payment' => 350000,
            'total_payment' => 700000,
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'color_name' => 'Hitam',
                    'quantity' => 10,
                    'size_mode' => 'chart',
                    'sizes' => ['M' => 4, 'L' => 6],
                    'unit_price_estimate' => 70000,
                ],
            ],
        ])->assertCreated();

        $orderId = $create->json('data.id');
        $orderCode = $create->json('data.order_code');

        // Not selesai yet -> no aktif rows
        $this->assertSame(0, DatasetItem::query()->where('origin', 'aktif')->count());

        // Transition to selesai
        $this->patchJson("/api/orders/{$orderId}/status", [
            'status' => Order::STATUS_SELESAI,
        ])->assertOk();

        $rows = DatasetItem::query()
            ->where('origin', 'aktif')
            ->where('order_code', $orderCode)
            ->get();

        $this->assertCount(2, $rows);
        $this->assertSame('BEM', $rows->first()->tipe_customer);
        $this->assertSame('cotton_combed', $rows->first()->material);
        $this->assertTrue($rows->first()->is_match);

        // Verify analytics summary does NOT double-count total_payment across the 2 size rows
        $summary = $this->getJson('/api/admin/analytics/summary?origin=aktif')
            ->assertOk()
            ->json();

        $this->assertSame(1, $summary['totals']['unique_orders']);
        $this->assertSame(10, $summary['totals']['total_pcs']);
        $this->assertSame(700000, $summary['totals']['omzet']);
        $this->assertSame(350000, $summary['totals']['total_dp']);
    }

    public function test_updating_completed_order_replaces_rows_without_duplicates(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $create = $this->postJson('/api/orders', [
            'customer_name' => 'HMP Informatika',
            'order_date' => '20261105',
            'deadline' => '20261125',
            'completion_date' => '20261124',
            'status' => Order::STATUS_SELESAI,
            'down_payment' => 500000,
            'total_payment' => 1000000,
            'items' => [
                [
                    'product_code' => 'PDH',
                    'material_code' => 'NAGATA',
                    'quantity' => 10,
                    'size_mode' => 'chart',
                    'sizes' => ['M' => 5, 'L' => 5],
                    'unit_price_estimate' => 100000,
                ],
            ],
        ])->assertCreated();

        $orderId = $create->json('data.id');
        $orderCode = $create->json('data.order_code');

        $this->assertSame(2, DatasetItem::query()->where('origin', 'aktif')->where('order_code', $orderCode)->count());

        // Update order with 3 sizes & new total_payment
        $this->putJson("/api/orders/{$orderId}", [
            'customer_name' => 'HMP Informatika',
            'order_date' => '20261105',
            'deadline' => '20261125',
            'completion_date' => '20261124',
            'status' => Order::STATUS_SELESAI,
            'down_payment' => 600000,
            'total_payment' => 1200000,
            'items' => [
                [
                    'product_code' => 'PDH',
                    'material_code' => 'NAGATA',
                    'quantity' => 12,
                    'size_mode' => 'chart',
                    'sizes' => ['S' => 2, 'M' => 5, 'L' => 5],
                    'unit_price_estimate' => 100000,
                ],
            ],
        ])->assertOk();

        $rows = DatasetItem::query()->where('origin', 'aktif')->where('order_code', $orderCode)->get();
        $this->assertCount(3, $rows);
        $this->assertSame(12, $rows->sum('quantity'));
        $this->assertSame(1200000, $rows->first()->total_payment);
        $this->assertSame('nagata_drill', $rows->first()->material);
    }

    public function test_changing_order_away_from_selesai_removes_active_rows(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $create = $this->postJson('/api/orders', [
            'customer_name' => 'Komunitas Sepeda',
            'order_date' => '20261110',
            'deadline' => '20261130',
            'completion_date' => '20261128',
            'status' => Order::STATUS_SELESAI,
            'down_payment' => 100000,
            'total_payment' => 200000,
            'items' => [
                [
                    'product_code' => 'LANYARD',
                    'quantity' => 20,
                    'size_mode' => 'none',
                    'unit_price_estimate' => 10000,
                ],
            ],
        ])->assertCreated();

        $orderId = $create->json('data.id');
        $orderCode = $create->json('data.order_code');

        $this->assertSame(1, DatasetItem::query()->where('origin', 'aktif')->where('order_code', $orderCode)->count());

        // Edit order to revert status to produksi
        $this->putJson("/api/orders/{$orderId}", [
            'customer_name' => 'Komunitas Sepeda',
            'order_date' => '20261110',
            'deadline' => '20261130',
            'status' => Order::STATUS_PRODUKSI,
            'down_payment' => 100000,
            'total_payment' => 200000,
            'items' => [
                [
                    'product_code' => 'LANYARD',
                    'quantity' => 20,
                    'size_mode' => 'none',
                    'unit_price_estimate' => 10000,
                ],
            ],
        ])->assertOk();

        $this->assertSame(0, DatasetItem::query()->where('origin', 'aktif')->where('order_code', $orderCode)->count());
    }

    public function test_dataset_list_and_csv_export_endpoints(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/orders', [
            'customer_name' => 'BEM Teknik',
            'order_date' => '20261112',
            'deadline' => '20261128',
            'completion_date' => '20261126',
            'status' => Order::STATUS_SELESAI,
            'down_payment' => 200000,
            'total_payment' => 400000,
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'quantity' => 5,
                    'size_mode' => 'chart',
                    'sizes' => ['L' => 5],
                    'unit_price_estimate' => 80000,
                ],
            ],
        ])->assertCreated();

        $list = $this->getJson('/api/admin/dataset?origin=aktif&search=Teknik')
            ->assertOk()
            ->json();

        $this->assertSame(1, $list['total']);
        $this->assertSame('BEM Teknik', $list['data'][0]['customer_name']);

        $export = $this->get('/api/admin/dataset/export?origin=aktif')
            ->assertOk();

        $content = $export->streamedContent();
        $this->assertStringContainsString('sep=;', $content);
        $this->assertStringContainsString('order_id;product_type', $content);
        $this->assertStringContainsString('BEM Teknik', $content);

        // Export order_final.csv (comma-delimited for DS Streamlit) with anonymization
        $ordersExport = $this->get('/api/admin/dataset/export?origin=aktif&type=orders&anonymize=1')
            ->assertOk();
        $ordersContent = $ordersExport->streamedContent();
        $ordersLines = array_filter(array_map('trim', explode("\n", $ordersContent)));
        $this->assertCount(2, $ordersLines); // 1 header + 1 unique order
        $this->assertStringStartsWith('order_id,customer_name,pic_name,order_date,', $ordersLines[0]);
        $this->assertStringNotContainsString('sep=;', $ordersContent);
        $this->assertStringNotContainsString('BEM Teknik', $ordersContent);
        $this->assertStringContainsString('Pelanggan #1', $ordersContent);
        $this->assertStringContainsString('BEM', $ordersContent);

        // Export order_item_final.csv (comma-delimited for DS Streamlit)
        $itemsExport = $this->get('/api/admin/dataset/export?origin=aktif&type=items')
            ->assertOk();
        $itemsContent = $itemsExport->streamedContent();
        $itemsLines = array_filter(array_map('trim', explode("\n", $itemsContent)));
        $this->assertCount(2, $itemsLines); // 1 header + 1 item row
        $this->assertStringStartsWith('item_id,order_id,product_type,material,', $itemsLines[0]);
        $this->assertStringNotContainsString('sep=;', $itemsContent);
        $this->assertStringContainsString('kaos', $itemsContent);
    }

    public function test_analytics_endpoints_require_authentication(): void
    {
        $this->getJson('/api/admin/analytics/summary')->assertUnauthorized();
        $this->getJson('/api/admin/dataset')->assertUnauthorized();
        $this->getJson('/api/admin/dataset/export')->assertUnauthorized();
    }
}
