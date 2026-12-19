<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductionPhotosScheduleAndReceiptTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
    }

    public function test_admin_can_set_pickup_date_upload_production_photos_and_customer_sees_receipts(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create();
        Sanctum::actingAs($admin);

        // Customer places order without pickup deadline
        $checkout = $this->postJson('/api/public/orders', [
            'customer_name' => 'Rina Kartika',
            'customer_contact' => '081234567890',
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'color_name' => 'Hitam',
                    'quantity' => 10,
                    'size_mode' => 'chart',
                    'sizes' => ['M' => 5, 'L' => 5],
                ],
            ],
        ])->assertStatus(201);

        $orderCode = $checkout->json('order_code');
        $order = Order::where('order_code', $orderCode)->firstOrFail();
        $this->assertNull($order->deadline);

        // Admin sets pickup date & time
        $targetDeadline = now()->addDays(14)->format('Y-m-d');
        $this->patchJson("/api/orders/{$order->id}/schedule", [
            'deadline' => $targetDeadline,
            'pickup_time' => '15:00',
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.deadline', $targetDeadline)
            ->assertJsonPath('data.pickup_time', '15:00');

        // Admin uploads production photo (valid 1x1 PNG without requiring GD extension)
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $photo = UploadedFile::fake()->createWithContent('proses-jahit.png', $pngBytes);
        $uploadRes = $this->post("/api/orders/{$order->id}/production-photos", [
            'photos' => [$photo],
            'caption' => 'Proses jahit batch pertama',
            'stage' => 'produksi',
        ], ['Accept' => 'application/json'])
            ->assertStatus(201)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.caption', 'Proses jahit batch pertama');

        $photoId = $uploadRes->json('data.0.id');

        // Simulate DP & Lunas recorded on order
        $order->update([
            'status' => Order::STATUS_SELESAI,
            'total_payment' => 1000000,
            'down_payment' => 500000,
            'completion_date' => now()->format('Y-m-d'),
        ]);

        // Public tracking exposes production_photos and digital_receipt, while hiding raw sensitive fields
        $this->getJson("/api/public/track/{$orderCode}")
            ->assertStatus(200)
            ->assertJsonPath('data.deadline', $targetDeadline)
            ->assertJsonPath('data.pickup_time', '15:00')
            ->assertJsonCount(1, 'data.production_photos')
            ->assertJsonPath('data.production_photos.0.caption', 'Proses jahit batch pertama')
            ->assertJsonPath('data.digital_receipt.has_dp_receipt', true)
            ->assertJsonPath('data.digital_receipt.has_lunas_receipt', true)
            ->assertJsonPath('data.digital_receipt.total_amount', 1000000)
            ->assertJsonPath('data.digital_receipt.dp_amount', 500000)
            ->assertJsonPath('data.digital_receipt.remaining_amount', 0)
            ->assertJsonMissingPath('data.down_payment')
            ->assertJsonMissingPath('data.total_payment')
            ->assertJsonMissingPath('data.customer_contact');

        // Admin deletes production photo
        $this->deleteJson("/api/orders/{$order->id}/production-photos/{$photoId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('order_production_photos', ['id' => $photoId]);
    }
}
