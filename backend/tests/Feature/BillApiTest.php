<?php

namespace Tests\Feature;

use App\Models\Bill;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BillApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_bills_require_login_and_default_to_monthly_reminders_without_posting_money(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $this->getJson('/api/bills')->assertUnauthorized();
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $this->postJson('/api/bills', ['name' => 'Internet', 'start_date' => '2026-12-01'])
            ->assertCreated()->assertJsonPath('data.frequency', 'monthly')
            ->assertJsonPath('data.reminder_time', '09:00')->assertJsonPath('data.reminder_enabled', true)
            ->assertJsonPath('data.amount', null)->assertJsonPath('data.upcoming_dates.0', '2026-12-01');
        $this->assertDatabaseHas('bills', ['user_id' => $user->id, 'name' => 'Internet']);
        $this->assertDatabaseCount('transactions', 0);
    }

    public function test_month_end_clamps_short_months_and_recovers_the_original_day(): void
    {
        $this->travelTo('2026-01-15 06:00:00');
        $user = User::factory()->create();
        Bill::factory()->create(['user_id' => $user->id, 'start_date' => '2026-01-31']);
        Sanctum::actingAs($user);
        $this->getJson('/api/bills?month=2026-02')->assertOk()
            ->assertJsonPath('data.items.0.due_dates', ['2026-02-28'])
            ->assertJsonPath('data.items.0.upcoming_dates.2', '2026-03-31');
    }

    public function test_weekly_and_yearly_schedules_use_their_original_anchor(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $weekly = Bill::factory()->create(['user_id' => $user->id, 'start_date' => '2026-11-02', 'frequency' => 'weekly']);
        $yearly = Bill::factory()->create(['user_id' => $user->id, 'start_date' => '2024-02-29', 'frequency' => 'yearly']);
        Sanctum::actingAs($user);
        $this->getJson("/api/bills/{$weekly->id}?month=2026-11")->assertOk()
            ->assertJsonPath('data.due_dates', ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
        $this->getJson("/api/bills/{$yearly->id}?month=2027-02")->assertOk()->assertJsonPath('data.due_dates', ['2027-02-28']);
        $this->getJson("/api/bills/{$yearly->id}?month=2028-02")->assertOk()->assertJsonPath('data.due_dates', ['2028-02-29']);
    }

    public function test_reminder_timestamps_respect_the_bill_timezone_and_daylight_saving(): void
    {
        $this->travelTo('2026-02-15 06:00:00');
        $user = User::factory()->create();
        $bill = Bill::factory()->create(['user_id' => $user->id, 'start_date' => '2026-03-01', 'timezone' => 'America/New_York']);
        Sanctum::actingAs($user);
        $this->getJson("/api/bills/{$bill->id}")->assertOk()
            ->assertJsonPath('data.reminders.0.at', '2026-03-01T14:00:00.000000Z')
            ->assertJsonPath('data.reminders.1.at', '2026-04-01T13:00:00.000000Z');
    }

    public function test_payment_is_per_period_and_retries_never_duplicate_expenses(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $bill = Bill::factory()->create(['user_id' => $user->id]);
        Sanctum::actingAs($user);
        $payload = ['due_date' => '2026-11-01', 'payment_date' => '2026-11-19', 'amount' => 350000, 'record_transaction' => true];
        $this->postJson("/api/bills/{$bill->id}/pay", $payload)->assertOk()->assertJsonPath('data.payments.0.amount', 350000);
        $this->postJson("/api/bills/{$bill->id}/pay", $payload)->assertOk();
        $this->assertDatabaseCount('bill_payments', 1);
        $this->assertDatabaseCount('transactions', 1);
        $this->assertDatabaseHas('transactions', ['user_id' => $user->id, 'type' => 'expense', 'amount' => 350000, 'category' => 'Tagihan']);
        $this->getJson('/api/bills?month=2026-12')->assertOk()
            ->assertJsonPath('data.items.0.due_dates', ['2026-12-01'])
            ->assertJsonPath('data.items.0.payments.0.due_date', '2026-11-01');
    }

    public function test_marking_already_recorded_payments_does_not_change_cash_again(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $bill = Bill::factory()->create(['user_id' => $user->id, 'amount' => null]);
        Sanctum::actingAs($user);
        $this->postJson("/api/bills/{$bill->id}/pay", ['due_date' => '2026-11-01', 'payment_date' => '2026-11-19', 'amount' => 250000, 'record_transaction' => false])->assertOk();
        $this->assertDatabaseCount('bill_payments', 1);
        $this->assertDatabaseCount('transactions', 0);
    }

    public function test_foreign_bills_are_hidden_and_cannot_be_changed_or_paid(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $own = Bill::factory()->create(['user_id' => $user->id]);
        $foreign = Bill::factory()->create();
        Sanctum::actingAs($user);
        $this->getJson('/api/bills')->assertOk()->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.id', $own->id);
        $this->getJson("/api/bills/{$foreign->id}")->assertNotFound();
        $this->putJson("/api/bills/{$foreign->id}", ['name' => 'Diubah', 'start_date' => '2026-11-01'])->assertNotFound();
        $this->postJson("/api/bills/{$foreign->id}/pay", ['due_date' => '2026-11-01', 'payment_date' => '2026-11-19', 'amount' => 1])->assertNotFound();
        $this->assertDatabaseCount('bill_payments', 0);
        $this->assertDatabaseCount('transactions', 0);
        $this->assertDatabaseMissing('bills', ['id' => $foreign->id, 'name' => 'Diubah']);
    }

    public function test_invalid_schedule_and_payment_dates_return_422_without_writes(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $this->postJson('/api/bills', ['name' => '', 'start_date' => 'invalid', 'reminder_time' => '25:90'])->assertUnprocessable()->assertJsonValidationErrors(['name', 'start_date', 'reminder_time']);
        $this->assertDatabaseCount('bills', 0);
        $bill = Bill::factory()->create(['user_id' => $user->id]);
        $this->postJson("/api/bills/{$bill->id}/pay", ['due_date' => '2026-11-02', 'payment_date' => '2026-11-19', 'amount' => 100])->assertUnprocessable()->assertJsonValidationErrors('due_date');
        $this->postJson("/api/bills/{$bill->id}/pay", ['due_date' => '2026-11-01', 'payment_date' => '2026-11-20', 'amount' => 100])->assertUnprocessable()->assertJsonValidationErrors('payment_date');
        $this->getJson('/api/bills?month=nonsense')->assertUnprocessable();
        $this->assertDatabaseCount('bill_payments', 0);
        $this->assertDatabaseCount('transactions', 0);
    }

    public function test_bill_estimates_reduce_available_money_but_only_payment_changes_actual_cash(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        Transaction::factory()->for($user)->create(['type' => 'income', 'amount' => 1000000, 'transaction_date' => '2026-11-01']);
        $bill = Bill::factory()->create(['user_id' => $user->id]);
        Bill::factory()->create(['user_id' => $user->id, 'active' => false, 'amount' => 999999]);
        Bill::factory()->create(['user_id' => $user->id, 'amount' => null]);
        Sanctum::actingAs($user);
        $this->getJson('/api/financial/summary')->assertOk()->assertJsonPath('data.cash_balance', 1000000)
            ->assertJsonPath('data.obligation_details.bills', 600000)->assertJsonPath('data.available_balance', 400000);
        $this->postJson("/api/bills/{$bill->id}/pay", ['due_date' => '2026-11-01', 'payment_date' => '2026-11-19', 'amount' => 300000])->assertOk();
        $this->getJson('/api/financial/summary')->assertOk()->assertJsonPath('data.cash_balance', 700000)
            ->assertJsonPath('data.obligation_details.bills', 300000)->assertJsonPath('data.available_balance', 400000);
    }

    public function test_paid_history_survives_pausing_and_cannot_be_rewritten_by_a_schedule_change(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $bill = Bill::factory()->create(['user_id' => $user->id]);
        Sanctum::actingAs($user);
        $this->postJson("/api/bills/{$bill->id}/pay", ['due_date' => '2026-11-01', 'payment_date' => '2026-11-19', 'amount' => 300000])->assertOk();
        $this->putJson("/api/bills/{$bill->id}", ['name' => 'Internet', 'start_date' => '2026-11-01', 'active' => false])->assertOk()->assertJsonPath('data.active', false)->assertJsonCount(1, 'data.payments');
        $this->putJson("/api/bills/{$bill->id}", ['name' => 'Internet', 'start_date' => '2026-11-02'])->assertUnprocessable();
        $this->assertDatabaseCount('bill_payments', 1);
    }

    public function test_pausing_a_yearly_bill_without_resending_frequency_preserves_its_schedule(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $bill = Bill::factory()->create(['user_id' => $user->id, 'frequency' => 'yearly']);
        Sanctum::actingAs($user);
        $this->postJson("/api/bills/{$bill->id}/pay", ['due_date' => '2026-11-01', 'payment_date' => '2026-11-19', 'amount' => 300000])->assertOk();
        $this->putJson("/api/bills/{$bill->id}", ['name' => 'Internet tahunan', 'start_date' => '2026-11-01', 'active' => false])->assertOk()->assertJsonPath('data.frequency', 'yearly')->assertJsonPath('data.active', false);
        $this->assertDatabaseHas('bills', ['id' => $bill->id, 'frequency' => 'yearly', 'active' => false]);
    }
}
