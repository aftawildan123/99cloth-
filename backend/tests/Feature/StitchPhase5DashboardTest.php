<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StitchPhase5DashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
    }

    public function test_operational_dashboard_endpoint_returns_all_metrics_and_excludes_null_revenue(): void
    {
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create());

        // Order 1: selesai with total_payment = 1_500_000 (BEM prefix, 2 sizes)
        $this->postJson('/api/orders', [
            'customer_name' => 'BEM Sains',
            'order_date' => '20261201',
            'deadline' => '20261220',
            'completion_date' => '20261210',
            'status' => Order::STATUS_SELESAI,
            'total_payment' => 1500000,
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'quantity' => 15,
                    'size_mode' => 'chart',
                    'sizes' => ['S' => 5, 'M' => 10],
                ],
            ],
        ])->assertCreated();

        // Order 2: active (produksi), null total_payment
        $this->postJson('/api/orders', [
            'customer_name' => 'HMP Sipil',
            'order_date' => '20261205',
            'deadline' => '20261225',
            'status' => Order::STATUS_PRODUKSI,
            'items' => [
                ['product_code' => 'LANYARD', 'quantity' => 25, 'size_mode' => 'none'],
            ],
        ])->assertCreated();

        $res = $this->getJson('/api/admin/dashboard?year=2026&month=12')
            ->assertOk()
            ->json();

        $this->assertSame(2, $res['cards']['total_orders']);
        $this->assertSame(1, $res['cards']['active_orders']);
        $this->assertSame(25, $res['cards']['active_pcs']);
        $this->assertSame(1, $res['cards']['completed_this_month']);
        $this->assertSame(100, $res['cards']['on_time_percent']);

        // Monthly trend December revenue = 1.50 million (not doubled, null excluded)
        $dec = collect($res['charts']['monthly_trend'])->firstWhere('month', 12);
        $this->assertSame(1500000, $dec['revenue']);
        $this->assertEquals(1.5, $dec['revenue_millions']);

        $this->assertCount(count(Order::STATUSES), $res['charts']['by_status']);
        $this->assertCount(2, $res['recent_orders']);
    }
}
