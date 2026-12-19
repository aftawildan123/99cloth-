<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminManagementAndReportsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_admin_can_manage_settings_products_and_contacts(): void
    {
        $this->getJson('/api/admin/settings')
            ->assertStatus(200)
            ->assertJsonStructure(['data' => ['business_name', 'tagline']]);

        $this->putJson('/api/admin/settings', [
            'settings' => ['tagline' => 'Tagline Baru'],
        ])->assertStatus(200)
            ->assertJsonPath('data.tagline', 'Tagline Baru');

        $createProduct = $this->postJson('/api/admin/products', [
            'code' => 'TOPI_CUSTOM',
            'name' => 'Topi Custom',
            'category' => 'Merchandise',
            'size_mode' => 'none',
        ])->assertStatus(201);

        $productId = $createProduct->json('data.id');

        $this->putJson("/api/admin/products/{$productId}", [
            'name' => 'Topi Bordir',
        ])->assertStatus(200)
            ->assertJsonPath('data.name', 'Topi Bordir');

        $this->patchJson("/api/admin/products/{$productId}/toggle")
            ->assertStatus(200)
            ->assertJsonPath('data.is_active', false);

        $contact = ContactMessage::create([
            'name' => 'Pelanggan Uji',
            'contact' => '0811111111',
            'message' => 'Halo admin',
            'is_read' => false,
        ]);

        $this->getJson('/api/admin/contacts?unread=1')
            ->assertStatus(200)
            ->assertJsonPath('meta.unread_count', 1);

        $this->patchJson("/api/admin/contacts/{$contact->id}/read")
            ->assertStatus(200)
            ->assertJsonPath('data.is_read', true);

        $this->deleteJson("/api/admin/contacts/{$contact->id}")
            ->assertStatus(200);
    }

    public function test_reports_summary_and_csv_export(): void
    {
        $this->postJson('/api/orders', [
            'customer_name' => 'Laporan Test',
            'order_date' => '20261208',
            'deadline' => '20261220',
            'total_payment' => 500000,
            'down_payment' => 250000,
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'quantity' => 10,
                    'size_mode' => 'chart',
                    'sizes' => ['M' => 10],
                    'unit_price_estimate' => 50000,
                ],
            ],
        ])->assertStatus(201);

        $this->getJson('/api/reports/summary')
            ->assertStatus(200)
            ->assertJsonPath('totals.total_orders', 1)
            ->assertJsonPath('totals.total_quantity', 10);

        $csv = $this->get('/api/reports/export');
        $csv->assertStatus(200)
            ->assertHeader('content-type', 'text/csv; charset=UTF-8');

        $content = $csv->streamedContent();
        $this->assertStringContainsString('order_code', $content);
        $this->assertStringContainsString('Laporan Test', $content);
    }
}
