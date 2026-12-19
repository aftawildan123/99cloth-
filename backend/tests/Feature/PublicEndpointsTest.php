<?php

namespace Tests\Feature;

use App\Models\Order;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicEndpointsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
    }

    public function test_public_catalog_and_product_detail(): void
    {
        $this->getJson('/api/public/catalog')
            ->assertStatus(200)
            ->assertJsonCount(13, 'products')
            ->assertJsonStructure(['products', 'colors', 'site_settings']);

        $this->getJson('/api/public/products/PDH')
            ->assertStatus(200)
            ->assertJsonPath('data.code', 'PDH');

        $this->getJson('/api/public/products/TIDAK_ADA')
            ->assertStatus(404);
    }

    public function test_public_web_checkout_and_order_tracking(): void
    {
        $checkout = $this->postJson('/api/public/orders', [
            'customer_name' => 'Dewi Lestari',
            'customer_contact' => '081299988877',
            'deadline' => now()->addDays(10)->format('Ymd'),
            'items' => [
                [
                    'product_code' => 'POLO',
                    'material_code' => 'COTTON_COMBED',
                    'color_name' => 'Navy',
                    'quantity' => 12,
                    'size_mode' => 'chart',
                    'sizes' => ['M' => 6, 'L' => 6],
                ],
            ],
        ]);

        $checkout->assertStatus(201)
            ->assertJsonPath('status', Order::STATUS_DRAFT)
            ->assertJsonPath('data.source', Order::SOURCE_WEB)
            ->assertJsonMissingPath('tracking_token')
            ->assertJsonMissingPath('data.tracking_token');

        $orderCode = $checkout->json('order_code');
        $this->assertMatchesRegularExpression('/^ORD-\d{4}-\d{4,}$/', $orderCode);

        $trackResponse = $this->getJson("/api/public/track/{$orderCode}")
            ->assertStatus(200)
            ->assertJsonPath('data.order_code', $orderCode)
            ->assertJsonPath('data.customer_name', 'Dewi L.')
            ->assertJsonMissingPath('data.tracking_token')
            ->assertJsonMissingPath('data.down_payment')
            ->assertJsonMissingPath('data.total_payment')
            ->assertJsonMissingPath('data.customer_contact');

        $this->assertArrayNotHasKey('note', $trackResponse->json('data.status_histories.0') ?? []);

        // Token pelacakan lama tidak lagi bisa dipakai untuk melacak
        $order = Order::where('order_code', $orderCode)->firstOrFail();
        $this->getJson("/api/public/track/{$order->tracking_token}")
            ->assertStatus(404)
            ->assertJsonPath('message', 'Pesanan tidak ditemukan. Periksa kembali kode pesanan Anda.');

        $this->getJson('/api/public/track/TIDAK-ADA')
            ->assertStatus(404)
            ->assertJsonPath('message', 'Pesanan tidak ditemukan. Periksa kembali kode pesanan Anda.');

        $this->getJson('/api/public/track')->assertStatus(422);
    }

    public function test_public_track_endpoint_is_throttled(): void
    {
        for ($i = 0; $i < 20; $i++) {
            $this->getJson('/api/public/track/TIDAK-ADA')->assertStatus(404);
        }

        $this->getJson('/api/public/track/TIDAK-ADA')->assertStatus(429);
    }

    public function test_public_contact_form_saves_message(): void
    {
        $this->postJson('/api/public/contact', [
            'name' => 'Hendra',
            'contact' => '081300011122',
            'message' => 'Tanya harga seragam.',
        ])->assertStatus(201);

        $this->assertDatabaseHas('contact_messages', [
            'name' => 'Hendra',
            'is_read' => false,
        ]);
    }
}
