<?php

namespace Tests\Feature;

use App\Models\ChatLog;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\User;
use App\Services\ChatbotImporterService;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use PDO;
use RuntimeException;
use Tests\TestCase;

class ChatbotIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
    }

    public function test_chat_gateway_logs_messages_and_imports_confirmed_order(): void
    {
        Http::fake([
            '*/chat' => Http::response([
                'reply' => 'Pesanan Anda sudah dicatat.',
                'intent' => 'konfirmasi',
                'state' => 'selesai',
                'order_code' => 'DRF-20261208-abcdef123456',
                'tracking_token' => str_repeat('x', 43),
                'order_summary' => '5 Kaos Cotton Combed',
                'draft' => [
                    'customer_name' => 'Siti Aminah',
                    'deadline' => '20261225',
                    'pickup_time' => '15:00',
                    'items' => [
                        [
                            'product_code' => 'KAOS',
                            'material_code' => 'COTTON_COMBED',
                            'color_name' => 'Putih',
                            'quantity' => 5,
                            'size_mode' => 'chart',
                            'sizes' => ['L' => 5],
                        ],
                    ],
                ],
            ], 200),
            '*/health' => Http::response(['status' => 'ok'], 200),
        ]);

        $this->getJson('/api/chat/health')
            ->assertStatus(200)
            ->assertJsonPath('status', 'ok');

        $response = $this->postJson('/api/chat', [
            'session_id' => 'web-sess-01',
            'text' => 'Setuju',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('state', 'selesai');

        $this->assertNotNull($response->json('synced_order_id'));
        $savedCode = $response->json('order_code');
        $this->assertMatchesRegularExpression('/^ORD-2026-\d{4,}$/', $savedCode);
        $this->assertDatabaseHas('orders', [
            'order_code' => $savedCode,
            'draft_id' => 'DRF-20261208-abcdef123456',
            'source' => Order::SOURCE_CHATBOT,
            'status' => Order::STATUS_DRAFT,
        ]);
        $this->assertEquals(
            2,
            ChatLog::query()->where('session_id', 'web-sess-01')->whereNotNull('order_id')->count()
        );
    }

    public function test_sqlite_importer_is_idempotent(): void
    {
        $tmpSqlite = storage_path('app/phpunit_chatbot.sqlite3');
        @unlink($tmpSqlite);

        try {
            $pdo = new PDO('sqlite:'.$tmpSqlite);
            $pdo->exec('CREATE TABLE orders (order_code TEXT, tracking_token TEXT, draft TEXT, status TEXT, created_at TEXT, updated_at TEXT)');
            $pdo->prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?)')->execute([
                'DRF-20261208-112233445566',
                str_repeat('y', 43),
                json_encode([
                    'customer_name' => 'Andi',
                    'deadline' => '20261230',
                    'pickup_time' => null,
                    'items' => [[
                        'product_code' => 'PDH',
                        'material_code' => 'NAGATA',
                        'quantity' => 4,
                        'size_mode' => 'chart',
                        'sizes' => ['M' => 2, '2XL' => 2],
                    ]],
                ]),
                'draft',
                '2026-12-08 10:00:00',
                '2026-12-08 10:00:00',
            ]);
            $pdo = null;

            $importer = app(ChatbotImporterService::class);
            $first = $importer->syncFromSqlite($tmpSqlite);
            $second = $importer->syncFromSqlite($tmpSqlite);

            $this->assertSame(1, $first['imported']);
            $this->assertSame(0, $second['imported']);
            $this->assertSame(1, $second['skipped']);
        } finally {
            @unlink($tmpSqlite);
        }
    }

    public function test_draft_endpoint_requires_api_key_and_is_idempotent(): void
    {
        config()->set('services.chatbot.api_key', 'test-chatbot-key');

        $payload = [
            'draft_id' => '99999999-1111-2222-3333-444444444444',
            'customer_name' => 'Rudi',
            'order_date' => '20261208',
            'deadline' => '20261229',
            'raw_message' => 'Pesan 3 jaket',
            'items' => [
                [
                    'product_code' => 'JAKET',
                    'material_code' => 'BABY_CANVAS',
                    'quantity' => 3,
                    'size_mode' => 'chart',
                    'sizes' => ['L' => 3],
                    'unit_price_estimate' => 150000,
                ],
            ],
        ];

        $this->postJson('/api/orders/draft', $payload)->assertStatus(401);

        $this->withHeader('X-API-Key', 'test-chatbot-key')
            ->postJson('/api/orders/draft', $payload)
            ->assertStatus(201)
            ->assertJsonPath('status', 'draft');

        $this->withHeader('X-API-Key', 'test-chatbot-key')
            ->postJson('/api/orders/draft', $payload)
            ->assertStatus(200);

        $this->assertDatabaseHas('order_items', [
            'quantity' => 3,
            'unit_price_estimate' => null,
        ]);
    }

    public function test_chat_forwards_bearer_token_and_enforces_buyer_session_ownership(): void
    {
        config()->set('services.chatbot.url', 'https://chatbot.example.test');
        config()->set('services.chatbot.api_key', 'secret-render-key');

        Http::fake([
            'https://chatbot.example.test/chat' => Http::response([
                'reply' => 'Siap, produk dicatat.',
                'intent' => 'buat_pesanan',
                'state' => 'mengumpulkan_data',
                'confidence' => 1.0,
                'draft' => null,
                'missing_fields' => [],
                'warnings' => [],
                'ready_to_submit' => false,
            ], 200),
        ]);

        // Buyer A creates a new session
        $newRes = $this->postJson('/api/chat/new')->assertStatus(201);
        $sessionId = $newRes->json('session_id');
        $this->assertNotEmpty($sessionId);

        // Buyer A sends a message
        $this->postJson('/api/chat', [
            'session_id' => $sessionId,
            'text' => 'mau pesan 30 kaos dan 20 ID Card',
        ])->assertStatus(200);

        Http::assertSent(function (HttpClientRequest $request) use ($sessionId): bool {
            return $request->url() === 'https://chatbot.example.test/chat'
                && $request->hasHeader('Authorization', 'Bearer secret-render-key')
                && $request['session_id'] === $sessionId
                && $request['text'] === 'mau pesan 30 kaos dan 20 ID Card';
        });

        // Buyer B (different buyer session token) cannot access or hijack Buyer A's session
        $this->withSession(['chat_buyer_token' => 'buyer-b-token'])
            ->postJson('/api/chat', [
                'session_id' => $sessionId,
                'text' => 'setuju',
            ])
            ->assertStatus(403);

        $this->withSession(['chat_buyer_token' => 'buyer-b-token'])
            ->getJson('/api/chat/history?session_id='.urlencode($sessionId))
            ->assertStatus(403);

        // Upstream /chat was still only called once (Buyer B blocked before forwarding)
        Http::assertSentCount(1);
    }

    public function test_chat_persists_openapi_order_submission_with_two_items_timezone_and_handoff(): void
    {
        $orderPayload = [
            'order_code' => 'DRF-20261209-DEMO99',
            'created_at' => '2026-12-09T22:35:00+07:00',
            'source' => 'chatbot',
            'status' => 'draft',
            'customer_name' => 'Panitia Demo',
            'customer_whatsapp' => '+6281200001234',
            'deadline' => '20261225',
            'pickup_time' => '14:30',
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'color_name' => null,
                    'quantity' => 30,
                    'size_mode' => 'chart',
                    'size_chart_id' => 'KAOS',
                    'sizes' => ['S' => 10, 'M' => 20],
                    'custom_spec' => null,
                    'notes' => null,
                    'unit_price_estimate' => null,
                ],
                [
                    'product_code' => 'ID_CARD',
                    'material_code' => null,
                    'color_name' => null,
                    'quantity' => 20,
                    'size_mode' => 'custom',
                    'size_chart_id' => null,
                    'sizes' => null,
                    'custom_spec' => ['width_cm' => 8.6, 'height_cm' => 5.4],
                    'notes' => null,
                    'unit_price_estimate' => null,
                ],
            ],
            'total_estimate' => null,
            'order_summary' => '30 Kaos Cotton Combed (S:10, M:20) + 20 ID Card (8.6 x 5.4 cm)',
        ];

        $handoff = [
            'reason' => 'lanjut_whatsapp',
            'label' => 'Kirim ke WhatsApp Admin',
            'url' => 'https://wa.me/6281234567890?text=Halo%20Admin%20DRF-20261209-DEMO99',
        ];

        Http::fake([
            '*/chat' => Http::response([
                'reply' => 'Pesanan berhasil dicatat.',
                'intent' => 'konfirmasi',
                'state' => 'selesai',
                'confidence' => 1.0,
                'draft' => null,
                'missing_fields' => [],
                'warnings' => [],
                'ready_to_submit' => false,
                'order' => $orderPayload,
                'handoff' => $handoff,
            ], 200),
        ]);

        $res = $this->postJson('/api/chat', [
            'session_id' => 'sess-demo-panitia',
            'text' => 'setuju',
        ])->assertStatus(200);

        $canonicalCode = $res->json('saved_order.order_code');
        $this->assertMatchesRegularExpression('/^ORD-2026-\d{4,}$/', $canonicalCode);
        $res->assertJsonPath('order_code', $canonicalCode)
            ->assertJsonPath('saved_order.created_at', '2026-12-09T22:35:00+07:00')
            ->assertJsonPath('handoff.label', 'Kirim ke WhatsApp Admin')
            ->assertJsonPath('handoff.url', "https://wa.me/6281234567890?text=Halo%20Admin%20{$canonicalCode}");

        $order = Order::query()
            ->with(['items.product', 'items.material', 'items.sizes'])
            ->where('draft_id', 'DRF-20261209-DEMO99')
            ->firstOrFail();

        $this->assertSame('Panitia Demo', $order->customer_name);
        $this->assertSame('+6281200001234', $order->customer_whatsapp);
        $this->assertSame('2026-12-25', $order->deadline?->format('Y-m-d'));
        $this->assertSame('14:30', $order->pickup_time);
        $this->assertSame('2026-12-09T22:35:00+07:00', $order->source_created_at);
        $this->assertNull($order->total_payment);
        $this->assertCount(2, $order->items);

        $kaosItem = $order->items->firstWhere('quantity', 30);
        $this->assertNotNull($kaosItem);
        $this->assertSame('KAOS', $kaosItem->product->code);
        $this->assertSame('COTTON_COMBED', $kaosItem->material->code);
        $this->assertNull($kaosItem->unit_price_estimate);
        $this->assertSame(['M' => 20, 'S' => 10], $kaosItem->sizes->pluck('quantity', 'size_code')->sortKeys()->all());

        $idCardItem = $order->items->firstWhere('quantity', 20);
        $this->assertNotNull($idCardItem);
        $this->assertSame('ID_CARD', $idCardItem->product->code);
        $this->assertSame('custom', $idCardItem->size_mode);
        $this->assertSame(['width_cm' => 8.6, 'height_cm' => 5.4], $idCardItem->custom_spec);
        $this->assertNull($idCardItem->unit_price_estimate);

        // Verify Admin dashboard API returns the order with both items and customer_whatsapp
        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/orders/{$order->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.order_code', $canonicalCode)
            ->assertJsonPath('data.customer_whatsapp', '+6281200001234')
            ->assertJsonPath('data.created_at', '2026-12-09T22:35:00+07:00')
            ->assertJsonCount(2, 'data.items');

        // Verify public tracking does NOT expose customer_whatsapp
        $trackData = $this->getJson("/api/public/track/{$canonicalCode}")
            ->assertStatus(200)
            ->json('data');
        $this->assertArrayNotHasKey('customer_whatsapp', $trackData);

        // Verify legacy order with null customer_whatsapp is readable in admin detail
        $legacy = $this->postJson('/api/orders', [
            'customer_name' => 'Pesanan Lama',
            'order_date' => '20261201',
            'deadline' => '20261220',
            'items' => [
                ['product_code' => 'LANYARD', 'quantity' => 10, 'size_mode' => 'none'],
            ],
        ])->assertCreated()->json('data');

        $this->getJson("/api/orders/{$legacy['id']}")
            ->assertOk()
            ->assertJsonPath('data.customer_whatsapp', null);
    }

    public function test_reprocessing_same_confirmation_order_does_not_duplicate_or_overwrite_admin_status(): void
    {
        $orderPayload = [
            'order_code' => 'DRF-20261209-IDEMP1',
            'created_at' => '2026-12-09T22:40:00+07:00',
            'source' => 'chatbot',
            'status' => 'draft',
            'customer_name' => 'Panitia Demo',
            'deadline' => '20261226',
            'pickup_time' => null,
            'items' => [
                [
                    'product_code' => 'LANYARD',
                    'material_code' => null,
                    'color_name' => 'Biru',
                    'quantity' => 50,
                    'size_mode' => 'none',
                    'size_chart_id' => null,
                    'sizes' => null,
                    'custom_spec' => null,
                    'notes' => null,
                    'unit_price_estimate' => null,
                ],
            ],
            'total_estimate' => null,
            'order_summary' => '50 Lanyard Biru',
        ];

        Http::fake([
            '*/chat' => Http::response([
                'reply' => 'Pesanan berhasil dicatat.',
                'intent' => 'konfirmasi',
                'state' => 'selesai',
                'confidence' => 1.0,
                'draft' => null,
                'missing_fields' => [],
                'warnings' => [],
                'ready_to_submit' => false,
                'order' => $orderPayload,
            ], 200),
        ]);

        // First confirmation saves the order
        $this->postJson('/api/chat', [
            'session_id' => 'sess-idemp',
            'text' => 'setuju',
        ])->assertStatus(200)->assertJsonPath('order_created', true);

        // Admin moves order status forward to konsultasi
        $order = Order::query()->where('draft_id', 'DRF-20261209-IDEMP1')->firstOrFail();
        $this->assertMatchesRegularExpression('/^ORD-2026-\d{4,}$/', $order->order_code);
        $order->update(['status' => Order::STATUS_KONSULTASI]);

        // Reprocessing the exact same confirmation response must NOT duplicate or revert status
        $this->postJson('/api/chat', [
            'session_id' => 'sess-idemp',
            'text' => 'setuju',
        ])->assertStatus(200)->assertJsonPath('order_created', false);

        $this->assertSame(1, Order::query()->where('draft_id', 'DRF-20261209-IDEMP1')->count());
        $this->assertSame(1, OrderItem::query()->where('order_id', $order->id)->count());
        $this->assertSame(Order::STATUS_KONSULTASI, $order->fresh()->status);
    }

    public function test_db_save_failure_returns_500_without_claiming_success_and_retry_save_succeeds(): void
    {
        $orderPayload = [
            'order_code' => 'DRF-20261209-RETRY1',
            'created_at' => '2026-12-09T22:45:00+07:00',
            'source' => 'chatbot',
            'status' => 'draft',
            'customer_name' => 'Panitia Demo',
            'deadline' => '20261228',
            'pickup_time' => '10:00',
            'items' => [
                [
                    'product_code' => 'KAOS',
                    'material_code' => 'COTTON_COMBED',
                    'color_name' => null,
                    'quantity' => 30,
                    'size_mode' => 'chart',
                    'size_chart_id' => 'KAOS',
                    'sizes' => ['S' => 10, 'M' => 20],
                    'custom_spec' => null,
                    'notes' => null,
                    'unit_price_estimate' => null,
                ],
                [
                    'product_code' => 'ID_CARD',
                    'material_code' => null,
                    'color_name' => null,
                    'quantity' => 20,
                    'size_mode' => 'custom',
                    'size_chart_id' => null,
                    'sizes' => null,
                    'custom_spec' => ['width_cm' => 8.6, 'height_cm' => 5.4],
                    'notes' => null,
                    'unit_price_estimate' => null,
                ],
            ],
            'total_estimate' => null,
            'order_summary' => '30 Kaos + 20 ID Card',
        ];

        $handoff = [
            'reason' => 'lanjut_whatsapp',
            'label' => 'Kirim ke WhatsApp Admin',
            'url' => 'https://wa.me/6281234567890?text=DRF-20261209-RETRY1',
        ];

        Http::fake([
            '*/chat' => Http::response([
                'reply' => 'Pesanan dikonfirmasi.',
                'intent' => 'konfirmasi',
                'state' => 'selesai',
                'confidence' => 1.0,
                'draft' => null,
                'missing_fields' => [],
                'warnings' => [],
                'ready_to_submit' => false,
                'order' => $orderPayload,
                'handoff' => $handoff,
            ], 200),
        ]);

        // Simulate DB save failure on first import
        $failingImporter = $this->mock(ChatbotImporterService::class);
        $failingImporter->shouldReceive('importFromChatResponse')
            ->once()
            ->andThrow(new RuntimeException('Simulasi database gagal menulis transaksi.'));

        $failRes = $this->postJson('/api/chat', [
            'session_id' => 'sess-retry-01',
            'text' => 'setuju',
        ])->assertStatus(500);

        $failRes->assertJsonPath('code', 'ORDER_PERSISTENCE_FAILED')
            ->assertJsonPath('retryable', true)
            ->assertJsonPath('pending_order.order_code', 'DRF-20261209-RETRY1');

        $this->assertDatabaseMissing('orders', ['order_code' => 'DRF-20261209-RETRY1']);

        // Restore real importer and retry saving with the exact same order payload & order_code
        $this->app->forgetInstance(ChatbotImporterService::class);

        $retryRes = $this->postJson('/api/chat/retry-save', [
            'session_id' => 'sess-retry-01',
            'order' => $failRes->json('pending_order'),
            'handoff' => $failRes->json('handoff'),
        ])->assertStatus(200);

        $canonicalRetryCode = $retryRes->json('saved_order.order_code');
        $this->assertMatchesRegularExpression('/^ORD-2026-\d{4,}$/', $canonicalRetryCode);
        $retryRes->assertJsonPath('order_code', $canonicalRetryCode)
            ->assertJsonPath('handoff.url', "https://wa.me/6281234567890?text={$canonicalRetryCode}");

        $this->assertDatabaseHas('orders', [
            'order_code' => $canonicalRetryCode,
            'draft_id' => 'DRF-20261209-RETRY1',
        ]);
        $saved = Order::query()->where('draft_id', 'DRF-20261209-RETRY1')->firstOrFail();
        $this->assertCount(2, $saved->items);
    }
}
