<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderCrudAndStatusTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_admin_can_create_order_with_size_normalization_and_custom_products(): void
    {
        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Budi Santoso',
            'customer_contact' => '081234567890',
            'order_date' => '20261208',
            'deadline' => '20261220',
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'color_name' => 'Hitam',
                    'quantity' => 10,
                    'size_mode' => 'chart',
                    'sizes' => ['M' => 4, '2XL' => 6],
                ],
                [
                    'product_code' => 'LANYARD',
                    'quantity' => 10,
                    'size_mode' => 'none',
                ],
                [
                    'product_code' => 'ID_CARD',
                    'quantity' => 10,
                    'size_mode' => 'custom',
                    'custom_spec' => ['width_cm' => 8.6, 'height_cm' => 5.4],
                ],
            ],
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.items.0.sizes.XXL', 6)
            ->assertJsonPath('data.items.0.sizes.M', 4);

        $orderId = $response->json('data.id');

        $this->getJson("/api/orders/{$orderId}")
            ->assertStatus(200)
            ->assertJsonCount(1, 'data.status_histories');

        $this->getJson('/api/orders?search=Budi&status=draft')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');
    }

    public function test_order_validation_rejects_invalid_material_sizes_and_deadline(): void
    {
        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Invalid Order',
            'order_date' => '20261220',
            'deadline' => '20261210',
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'OXFORD',
                    'quantity' => 10,
                    'size_mode' => 'chart',
                    'sizes' => ['M' => 5],
                ],
                [
                    'product_code' => 'ID_CARD',
                    'quantity' => 5,
                    'size_mode' => 'custom',
                    'custom_spec' => ['width_cm' => 0, 'height_cm' => -1],
                ],
            ],
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors([
                'deadline',
                'items.0.material_code',
                'items.0.sizes',
                'items.1.custom_spec.width_cm',
                'items.1.custom_spec.height_cm',
            ]);
    }

    public function test_sequential_status_transition_and_minimum_deposit_rule(): void
    {
        $create = $this->postJson('/api/orders', [
            'customer_name' => 'Ani Wijaya',
            'order_date' => '20261208',
            'deadline' => '20261220',
            'total_payment' => 1000000,
            'down_payment' => 400000,
            'items' => [
                [
                    'product_code' => 'PDH',
                    'material_code' => 'NAGATA',
                    'quantity' => 5,
                    'size_mode' => 'chart',
                    'sizes' => ['L' => 5],
                ],
            ],
        ]);
        $orderId = $create->json('data.id');

        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'konsultasi'])
            ->assertStatus(200);

        // Tidak boleh lompat langsung ke produksi
        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'produksi'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['status']);

        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'menunggu_dp'])
            ->assertStatus(200);

        // DP 40% (< 50%) ditolak saat masuk tahap desain
        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'desain'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['down_payment']);

        // DP 50% diterima
        $this->patchJson("/api/orders/{$orderId}/status", [
            'status' => 'desain',
            'down_payment' => 500000,
        ])->assertStatus(200)
            ->assertJsonPath('data.status', 'desain');
    }
}
