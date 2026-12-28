<?php

namespace Tests\Feature\Api;

use App\Models\Category;
use App\Models\Debt;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FinancialSummaryApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_summary_is_calculated_by_laravel_for_requested_period_and_user(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        Transaction::factory()->for($user)->create(['type' => 'income', 'amount' => 3100000, 'transaction_date' => '2026-09-01']);
        Transaction::factory()->for($user)->create(['type' => 'expense', 'amount' => 1250000, 'transaction_date' => '2026-09-02']);
        Transaction::factory()->for($user)->create(['type' => 'income', 'amount' => 999999, 'transaction_date' => '2026-08-31']);
        Transaction::factory()->for($otherUser)->create(['type' => 'expense', 'amount' => 999999, 'transaction_date' => '2026-09-02']);
        Debt::factory()->for($user)->create(['type' => 'debt', 'amount' => 750000, 'status' => 'pending']);
        Debt::factory()->for($user)->create(['type' => 'receivable', 'amount' => 200000, 'status' => 'pending']);
        Debt::factory()->for($user)->create(['type' => 'debt', 'amount' => 500000, 'status' => 'paid']);
        Sanctum::actingAs($user);

        $this->getJson('/api/financial/summary?date_from=2026-09-01&date_to=2026-09-30')
            ->assertOk()
            ->assertJsonPath('data.income', 3100000)
            ->assertJsonPath('data.expense', 1250000)
            ->assertJsonPath('data.balance', 1850000)
            ->assertJsonPath('data.debt', 750000)
            ->assertJsonPath('data.receivable', 200000);
    }

    public function test_categories_only_include_authenticated_users_categories(): void
    {
        $user = User::factory()->create();
        Category::factory()->for($user)->create(['type' => 'expense', 'name' => 'Makanan']);
        Category::factory()->for($user)->create(['type' => 'income', 'name' => 'Gaji']);
        Category::factory()->for(User::factory()->create())->create(['type' => 'expense', 'name' => 'Rahasia']);
        Sanctum::actingAs($user);

        $this->getJson('/api/financial/categories')
            ->assertOk()
            ->assertJsonCount(1, 'data.expense')
            ->assertJsonCount(1, 'data.income')
            ->assertJsonMissing(['name' => 'Rahasia']);
    }
}
