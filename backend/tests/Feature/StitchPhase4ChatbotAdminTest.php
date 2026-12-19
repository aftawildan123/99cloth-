<?php

namespace Tests\Feature;

use App\Models\ChatLog;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StitchPhase4ChatbotAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
    }

    public function test_admin_chat_sessions_requires_auth_and_lists_sessions(): void
    {
        $this->getJson('/api/admin/chat/sessions')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create());

        ChatLog::create([
            'session_id' => 'sess-abc',
            'role' => ChatLog::ROLE_USER,
            'message' => 'Halo mau tanya kaos',
            'created_at' => now(),
        ]);
        ChatLog::create([
            'session_id' => 'sess-abc',
            'role' => ChatLog::ROLE_BOT,
            'message' => 'Silakan pilih bahan kaos.',
            'created_at' => now(),
        ]);

        $this->getJson('/api/admin/chat/sessions')
            ->assertOk()
            ->assertJsonPath('summary.sessions_today', 1)
            ->assertJsonPath('summary.drafts_created', 0)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.outcome_label', 'Tanya Produk');

        $this->getJson('/api/admin/chat/sessions/sess-abc')
            ->assertOk()
            ->assertJsonCount(2, 'messages');
    }
}
