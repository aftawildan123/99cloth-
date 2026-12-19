<?php

namespace Tests\Feature;

use App\Models\Color;
use App\Models\Material;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MasterDataCrudTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_materials_crud_and_409_when_used_in_order(): void
    {
        $kaos = Product::query()->where('code', 'KAOS')->firstOrFail();

        $created = $this->postJson('/api/admin/materials', [
            'code' => 'COMBED_24S',
            'name' => 'Cotton Combed 24s',
            'product_ids' => [$kaos->id],
        ])->assertCreated()->json('data');

        $this->putJson("/api/admin/materials/{$created['id']}", [
            'name' => 'Combed 24s Premium',
            'product_ids' => [$kaos->id],
        ])->assertOk()->assertJsonPath('data.name', 'Combed 24s Premium');

        // Delete unused succeeds
        $this->deleteJson("/api/admin/materials/{$created['id']}")->assertOk();

        // Delete used material returns 409
        $usedMat = Material::query()->where('code', 'COTTON_COMBED')->firstOrFail();
        $this->postJson('/api/orders', [
            'customer_name' => 'Pemesan Bahan',
            'order_date' => '20261210',
            'deadline' => '20261225',
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'quantity' => 5,
                    'size_mode' => 'chart',
                    'sizes' => ['S' => 5],
                ],
            ],
        ])->assertCreated();

        $this->deleteJson("/api/admin/materials/{$usedMat->id}")
            ->assertStatus(409);
    }

    public function test_colors_crud_and_409_when_used_in_order(): void
    {
        $created = $this->postJson('/api/admin/colors', [
            'name' => 'Hijau Sage',
        ])->assertCreated()->json('data');

        $this->putJson("/api/admin/colors/{$created['id']}", [
            'name' => 'Sage Tua',
        ])->assertOk()->assertJsonPath('data.name', 'Sage Tua');

        $this->postJson('/api/orders', [
            'customer_name' => 'Pemesan Warna',
            'order_date' => '20261210',
            'deadline' => '20261225',
            'items' => [
                [
                    'product_code' => 'LANYARD',
                    'color_name' => 'Sage Tua',
                    'quantity' => 10,
                    'size_mode' => 'none',
                ],
            ],
        ])->assertCreated();

        $this->deleteJson("/api/admin/colors/{$created['id']}")
            ->assertStatus(409);

        $unused = Color::create(['name' => 'Kuning Lemon']);
        $this->deleteJson("/api/admin/colors/{$unused->id}")->assertOk();
    }

    public function test_product_variants_and_size_chart_sync_and_validation(): void
    {
        $kaos = Product::query()->where('code', 'KAOS')->firstOrFail();

        $this->putJson("/api/admin/products/{$kaos->id}", [
            'variants' => ['Reguler', 'Oversize'],
        ])->assertOk()->assertJsonPath('data.variants', ['Reguler', 'Oversize']);

        // Invalid variant rejected on order
        $this->postJson('/api/orders', [
            'customer_name' => 'Pemesan Varian',
            'order_date' => '20261210',
            'deadline' => '20261225',
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'variant' => 'Crop Top',
                    'quantity' => 5,
                    'size_mode' => 'chart',
                    'sizes' => ['S' => 5],
                ],
            ],
        ])->assertStatus(422);

        // Sync size charts
        $this->putJson("/api/admin/products/{$kaos->id}/sizes", [
            'sizes' => [
                ['size_code' => 'S', 'width_cm' => 48, 'length_cm' => 68, 'sort_order' => 1],
                ['size_code' => 'M', 'width_cm' => 50, 'length_cm' => 70, 'sort_order' => 2],
            ],
        ])->assertOk()->assertJsonCount(2, 'data.size_charts');
    }
}
