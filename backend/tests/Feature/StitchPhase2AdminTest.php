<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\Order;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StitchPhase2AdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
    }

    public function test_admin_badges_returns_draft_orders_and_unread_messages_count(): void
    {
        Sanctum::actingAs(User::factory()->create());

        ContactMessage::create(['name' => 'Ani', 'contact' => '08111', 'message' => 'Halo', 'is_read' => false]);
        ContactMessage::create(['name' => 'Budi', 'contact' => '08222', 'message' => 'Sudah baca', 'is_read' => true]);

        $this->postJson('/api/orders', [
            'customer_name' => 'Pemesan Draft',
            'order_date' => '20261210',
            'deadline' => '20261225',
            'items' => [
                ['product_code' => 'LANYARD', 'quantity' => 10, 'size_mode' => 'none'],
            ],
        ])->assertCreated();

        $this->getJson('/api/admin/badges')
            ->assertOk()
            ->assertJson([
                'draft_orders' => 1,
                'unread_messages' => 1,
            ]);
    }

    public function test_orders_filter_by_product_date_range_and_pics_endpoint(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/orders', [
            'customer_name' => 'Client A',
            'pic_name' => 'Fajar',
            'order_date' => '20261205',
            'deadline' => '20261220',
            'items' => [
                ['product_code' => 'LANYARD', 'quantity' => 15, 'size_mode' => 'none'],
            ],
        ])->assertCreated();

        $this->postJson('/api/orders', [
            'customer_name' => 'Client B',
            'pic_name' => 'Sari',
            'order_date' => '20261210',
            'deadline' => '20261228',
            'items' => [
                ['product_code' => 'ID_CARD', 'quantity' => 20, 'size_mode' => 'custom', 'custom_spec' => ['width_cm' => 8.6, 'height_cm' => 5.4]],
            ],
        ])->assertCreated();

        $this->getJson('/api/orders?product=ID_CARD&date_from=2026-12-08&date_to=2026-12-12')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.customer_name', 'Client B');

        $this->getJson('/api/admin/pics')
            ->assertOk()
            ->assertJsonPath('data', ['Fajar', 'Sari']);
    }

    public function test_admin_notes_saved_and_hidden_from_public_tracking(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $create = $this->postJson('/api/orders', [
            'customer_name' => 'Client Notes',
            'order_date' => '20261210',
            'deadline' => '20261225',
            'items' => [
                ['product_code' => 'LANYARD', 'quantity' => 10, 'size_mode' => 'none'],
            ],
        ])->assertCreated();

        $id = $create->json('data.id');
        $code = $create->json('data.order_code');

        $this->patchJson("/api/orders/{$id}/status", [
            'status' => Order::STATUS_KONSULTASI,
            'note' => 'Catatan pelanggan',
            'admin_notes' => 'Catatan rahasia internal admin',
        ])->assertOk()->assertJsonPath('data.admin_notes', 'Catatan rahasia internal admin');

        $track = $this->getJson("/api/public/track/{$code}")
            ->assertOk()
            ->json('data');

        $this->assertArrayNotHasKey('admin_notes', $track);
    }

    public function test_login_rate_limiting_returns_429_after_5_attempts(): void
    {
        User::factory()->create([
            'email' => 'rate@99cloth.test',
            'password' => bcrypt('password123'),
        ]);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', [
                'email' => 'rate@99cloth.test',
                'password' => 'wrong',
            ])->assertStatus(401);
        }

        $this->postJson('/api/login', [
            'email' => 'rate@99cloth.test',
            'password' => 'wrong',
        ])->assertStatus(429);
    }
}
