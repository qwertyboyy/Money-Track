<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProtectedRoutesTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_protected_route_returns_401_without_token(): void
    {
        $this->getJson('/api/transactions')
            ->assertUnauthorized()
            ->assertExactJson([
                'success' => false,
                'message' => 'Silakan masuk untuk melanjutkan.',
                'data' => null,
                'errors' => null,
            ]);
    }

    public function test_authenticated_request_reaches_finance_endpoint(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/transactions')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.items', []);
    }
}
