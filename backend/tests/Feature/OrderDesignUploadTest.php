<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderDesign;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class OrderDesignUploadTest extends TestCase
{
    use RefreshDatabase;

    private const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
        Storage::fake('public');
    }

    private function fakePng(string $name = 'design.png'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, base64_decode(self::TINY_PNG_BASE64));
    }

    private function createWebOrder(): Order
    {
        $res = $this->postJson('/api/public/orders', [
            'customer_name' => 'Budi Santoso',
            'customer_contact' => '081234567890',
            'deadline' => now()->addDays(14)->format('Ymd'),
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'quantity' => 10,
                    'size_mode' => 'chart',
                    'sizes' => ['M' => 5, 'L' => 5],
                ],
            ],
        ])->assertStatus(201);

        return Order::where('order_code', $res->json('order_code'))->firstOrFail();
    }

    public function test_upload_designs_success(): void
    {
        $order = $this->createWebOrder();
        $file1 = $this->fakePng('mockup depan.png');
        $file2 = $this->fakePng('mockup belakang.png');

        $res = $this->post("/api/public/orders/{$order->order_code}/designs", [
            'designs' => [$file1, $file2],
        ], ['Accept' => 'application/json']);

        $res->assertStatus(201)
            ->assertJsonCount(2, 'data');

        $this->assertDatabaseCount('order_designs', 2);
        $design = OrderDesign::first();
        Storage::disk('public')->assertExists($design->path);
        $this->assertStringStartsWith("designs/{$order->id}/", $design->path);
    }

    public function test_rejects_non_image_or_svg_mime(): void
    {
        $order = $this->createWebOrder();
        $svg = UploadedFile::fake()->create('vector.svg', 50, 'image/svg+xml');

        $this->post("/api/public/orders/{$order->order_code}/designs", [
            'designs' => [$svg],
        ], ['Accept' => 'application/json'])->assertStatus(422);

        $pdf = UploadedFile::fake()->create('doc.pdf', 100, 'application/pdf');
        $this->post("/api/public/orders/{$order->order_code}/designs", [
            'designs' => [$pdf],
        ], ['Accept' => 'application/json'])->assertStatus(422);
    }

    public function test_rejects_more_than_5_files(): void
    {
        $order = $this->createWebOrder();
        $files = [];
        for ($i = 0; $i < 6; $i++) {
            $files[] = $this->fakePng("img{$i}.png");
        }

        $this->post("/api/public/orders/{$order->order_code}/designs", [
            'designs' => $files,
        ], ['Accept' => 'application/json'])->assertStatus(422);

        $first3 = [
            $this->fakePng('a.png'),
            $this->fakePng('b.png'),
            $this->fakePng('c.png'),
        ];
        $this->post("/api/public/orders/{$order->order_code}/designs", [
            'designs' => $first3,
        ], ['Accept' => 'application/json'])->assertStatus(201);

        $next3 = [
            $this->fakePng('d.png'),
            $this->fakePng('e.png'),
            $this->fakePng('f.png'),
        ];
        $this->post("/api/public/orders/{$order->order_code}/designs", [
            'designs' => $next3,
        ], ['Accept' => 'application/json'])->assertStatus(403);
    }

    public function test_rejects_upload_after_60_minutes(): void
    {
        $order = $this->createWebOrder();
        Order::where('id', $order->id)->update(['created_at' => now()->subMinutes(61)]);

        $file = $this->fakePng('late.png');

        $this->post("/api/public/orders/{$order->order_code}/designs", [
            'designs' => [$file],
        ], ['Accept' => 'application/json'])->assertStatus(403);
    }

    public function test_rejects_upload_when_status_is_not_draft(): void
    {
        $order = $this->createWebOrder();
        $order->update(['status' => Order::STATUS_KONSULTASI]);

        $file = $this->fakePng('design.png');

        $this->post("/api/public/orders/{$order->order_code}/designs", [
            'designs' => [$file],
        ], ['Accept' => 'application/json'])->assertStatus(403);
    }
}
