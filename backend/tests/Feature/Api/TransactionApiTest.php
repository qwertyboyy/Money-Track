<?php

namespace Tests\Feature\Api;

use App\Models\Category;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TransactionApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_valid_payload_creates_transaction_and_returns_201(): void
    {
        $user = User::factory()->create();
        Category::factory()->for($user)->create(['type' => 'expense', 'name' => 'Makanan']);
        Sanctum::actingAs($user);

        $this->postJson('/api/transactions', [
            'type' => 'expense',
            'amount' => 35000,
            'category' => 'Makanan',
            'description' => 'Makan siang',
            'transaction_date' => '2026-09-02',
        ])->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.amount', 35000)
            ->assertJsonPath('data.category', 'Makanan');

        $this->assertDatabaseHas('transactions', [
            'user_id' => $user->id,
            'type' => 'expense',
            'amount' => 35000,
            'category' => 'Makanan',
        ]);
    }

    public function test_rejects_category_that_does_not_match_user_and_type(): void
    {
        $user = User::factory()->create();
        Category::factory()->for($user)->create(['type' => 'income', 'name' => 'Gaji']);
        Sanctum::actingAs($user);

        $this->postJson('/api/transactions', [
            'type' => 'expense',
            'amount' => 35000,
            'category' => 'Gaji',
            'transaction_date' => '2026-09-02',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['category']);

        $this->assertDatabaseCount('transactions', 0);
    }

    public function test_history_only_returns_authenticated_users_filtered_transactions(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        Transaction::factory()->for($user)->create([
            'type' => 'expense',
            'transaction_date' => '2026-09-02',
        ]);
        Transaction::factory()->for($user)->create([
            'type' => 'income',
            'transaction_date' => '2026-09-01',
        ]);
        Transaction::factory()->for($otherUser)->create([
            'type' => 'expense',
            'transaction_date' => '2026-09-02',
        ]);
        Sanctum::actingAs($user);

        $this->getJson('/api/transactions?type=expense&date_from=2026-09-01&date_to=2026-09-30')
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.items.0.type', 'expense');
    }

    public function test_owner_can_update_and_delete_transaction(): void
    {
        $user = User::factory()->create();
        Category::factory()->for($user)->create(['type' => 'income', 'name' => 'Gaji']);
        $transaction = Transaction::factory()->for($user)->create();
        Sanctum::actingAs($user);

        $this->putJson("/api/transactions/{$transaction->id}", [
            'type' => 'income',
            'amount' => 5000000,
            'category' => 'Gaji',
            'description' => 'Gaji bulanan',
            'transaction_date' => '2026-09-01',
        ])->assertOk()
            ->assertJsonPath('data.amount', 5000000);

        $this->deleteJson("/api/transactions/{$transaction->id}")
            ->assertOk();

        $this->assertDatabaseMissing('transactions', ['id' => $transaction->id]);
    }

    public function test_returns_403_when_accessing_another_users_transaction(): void
    {
        $user = User::factory()->create();
        $transaction = Transaction::factory()->for(User::factory()->create())->create();
        Sanctum::actingAs($user);

        $this->getJson("/api/transactions/{$transaction->id}")
            ->assertForbidden()
            ->assertJsonPath('success', false);
    }
}
