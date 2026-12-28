<?php

namespace Tests\Feature\Api;

use App\Models\Debt;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DebtApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_valid_payload_creates_debt_and_returns_201(): void
    {
        $this->travelTo('2026-09-02 12:00:00');
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/debts', [
            'person_name' => 'Andi',
            'type' => 'debt',
            'amount' => 300000,
            'description' => 'Pinjaman',
            'due_date' => '2026-09-10',
        ])->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.person_name', 'Andi');

        $this->assertDatabaseHas('debts', [
            'user_id' => $user->id,
            'person_name' => 'Andi',
            'status' => 'pending',
        ]);
    }

    public function test_overdue_is_calculated_from_due_date_without_persisting_manual_status(): void
    {
        $this->travelTo('2026-09-02 12:00:00');
        $user = User::factory()->create();
        Debt::factory()->for($user)->create(['due_date' => '2026-09-01', 'status' => 'pending']);
        Debt::factory()->for($user)->create(['due_date' => '2026-09-10', 'status' => 'pending']);
        Sanctum::actingAs($user);

        $this->getJson('/api/debts?status=overdue')
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.status', 'overdue');

        $this->assertDatabaseMissing('debts', ['status' => 'overdue']);
    }

    public function test_owner_can_update_and_mark_debt_paid(): void
    {
        $user = User::factory()->create();
        $debt = Debt::factory()->for($user)->create(['status' => 'pending']);
        Sanctum::actingAs($user);

        $this->putJson("/api/debts/{$debt->id}", [
            'person_name' => 'Budi',
            'type' => 'receivable',
            'amount' => 200000,
            'description' => null,
            'due_date' => '2026-09-15',
        ])->assertOk()
            ->assertJsonPath('data.type', 'receivable');

        $this->postJson("/api/debts/{$debt->id}/pay")
            ->assertOk()
            ->assertJsonPath('data.status', 'paid');

        $this->assertDatabaseHas('debts', ['id' => $debt->id, 'status' => 'paid']);
    }

    public function test_returns_403_when_updating_another_users_debt(): void
    {
        $user = User::factory()->create();
        $debt = Debt::factory()->for(User::factory()->create())->create();
        Sanctum::actingAs($user);

        $this->putJson("/api/debts/{$debt->id}", [
            'person_name' => 'Budi',
            'type' => 'debt',
            'amount' => 200000,
        ])->assertForbidden()
            ->assertJsonPath('message', 'Anda tidak memiliki akses ke data ini.');
    }
}
