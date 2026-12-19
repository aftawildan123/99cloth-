<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthAndMasterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MasterDataSeeder::class);
    }

    public function test_admin_can_login_and_logout_with_sanctum(): void
    {
        $user = User::factory()->create([
            'email' => 'admin@99cloth.local',
            'password' => 'secret123',
        ]);

        $badLogin = $this->postJson('/api/login', [
            'email' => 'admin@99cloth.local',
            'password' => 'wrong-password',
        ]);
        $badLogin->assertStatus(401);

        $login = $this->postJson('/api/login', [
            'email' => 'admin@99cloth.local',
            'password' => 'secret123',
        ]);

        $login->assertStatus(200)
            ->assertJsonStructure(['token', 'token_type', 'user' => ['id', 'name', 'email']]);

        $token = $login->json('token');

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertStatus(200)
            ->assertJsonPath('email', $user->email);

        $this->withToken($token)
            ->postJson('/api/logout')
            ->assertStatus(200);
    }

    public function test_master_products_returns_seeded_catalog_with_materials_and_sizes(): void
    {
        $response = $this->getJson('/api/master/products');

        $response->assertStatus(200)
            ->assertJsonCount(13, 'data')
            ->assertJsonFragment(['code' => 'PDH'])
            ->assertJsonFragment(['code' => 'PDL'])
            ->assertJsonFragment(['code' => 'VEST'])
            ->assertJsonFragment(['code' => 'POLO'])
            ->assertJsonFragment(['code' => 'WORK_TSHIRT'])
            ->assertJsonFragment(['code' => 'LANYARD'])
            ->assertJsonFragment(['code' => 'ID_CARD']);
    }
}
