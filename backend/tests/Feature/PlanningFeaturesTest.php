<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Debt;
use App\Models\RecurringSchedule;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlanningFeaturesTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_calendar_keeps_completed_history_and_filters_by_local_schedule_date(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $response = $this->postJson('/api/tasks', [
            'title' => 'Pagi di Jakarta', 'deadline' => '2026-11-20T00:30:00+07:00',
            'occurrence_date' => '2026-11-20', 'all_day' => false, 'reminder_enabled' => true,
            'remind_at' => '2026-11-20T00:20:00+07:00',
        ])->assertCreated()->assertJsonPath('data.schedule_date', '2026-11-20')
            ->assertJsonPath('data.deadline', '2026-11-19T17:30:00.000000Z')
            ->assertJsonPath('data.remind_at', '2026-11-19T17:20:00.000000Z');
        $id = $response->json('data.id');
        Task::factory()->for($user)->create(['deadline' => '2026-10-01']);
        Task::factory()->for(User::factory()->create())->create(['occurrence_date' => '2026-11-20']);
        $this->postJson("/api/tasks/{$id}/complete")->assertOk();
        $this->getJson('/api/tasks?date_from=2026-11-20&date_to=2026-11-20')
            ->assertOk()->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.status', 'COMPLETED');
        $this->assertDatabaseHas('task_logs', ['task_id' => $id, 'action' => 'completed']);
        $this->postJson("/api/tasks/{$id}/progress", ['progress' => 0])->assertOk()->assertJsonPath('data.status', 'TODO')->assertJsonPath('data.completed_at', null);
    }

    public function test_title_only_task_is_saved_without_forcing_a_date_or_reminder(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/tasks', ['title' => 'Baca buku'])->assertCreated()
            ->assertJsonPath('data.status', 'TODO')->assertJsonPath('data.deadline', null);
        $this->assertDatabaseHas('tasks', ['title' => 'Baca buku']);
    }

    public function test_invalid_reminder_and_repeating_task_without_date_return_422_without_creating_records(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/tasks', ['title' => 'Salah', 'deadline' => '2026-11-20T10:00:00Z', 'reminder_enabled' => true, 'remind_at' => '2026-11-20T11:00:00Z'])
            ->assertUnprocessable()->assertJsonValidationErrors('remind_at');
        $this->postJson('/api/tasks', ['title' => 'Berulang', 'recurrence' => 'daily'])
            ->assertUnprocessable()->assertJsonValidationErrors(['deadline', 'occurrence_date']);
        $this->assertDatabaseCount('tasks', 0);
        $this->assertDatabaseCount('recurring_schedules', 0);
    }

    public function test_monthly_tasks_keep_month_end_anchor_and_completion_is_independent(): void
    {
        $this->travelTo('2026-01-30 06:00:00');
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $response = $this->postJson('/api/tasks', [
            'title' => 'Laporan bulanan', 'deadline' => '2026-01-31T09:00:00+07:00',
            'occurrence_date' => '2026-01-31', 'all_day' => false, 'recurrence' => 'monthly',
            'timezone' => 'Asia/Jakarta', 'reminder_enabled' => true, 'remind_at' => '2026-01-31T08:50:00+07:00',
        ])->assertCreated();
        $schedule = $response->json('data.recurring_schedule_id');
        $this->assertDatabaseHas('tasks', ['recurring_schedule_id' => $schedule, 'occurrence_date' => '2026-02-28 00:00:00', 'deadline' => '2026-02-28 02:00:00', 'remind_at' => '2026-02-28 01:50:00']);
        $this->assertDatabaseHas('tasks', ['recurring_schedule_id' => $schedule, 'occurrence_date' => '2026-03-31 00:00:00']);
        $this->postJson('/api/tasks/'.$response->json('data.id').'/complete')->assertOk();
        $this->getJson('/api/tasks?date_from=2026-02-28&date_to=2026-02-28')->assertOk()->assertJsonPath('data.items.0.status', 'TODO');
        $this->getJson('/api/tasks')->assertOk();
        $this->assertDatabaseCount('tasks', 4);
    }

    public function test_stopping_repetition_preserves_past_and_completed_history(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $response = $this->postJson('/api/tasks', [
            'title' => 'Rutinitas', 'deadline' => '2026-11-19T09:00:00+07:00',
            'occurrence_date' => '2026-11-19', 'recurrence' => 'daily', 'timezone' => 'Asia/Jakarta',
        ])->assertCreated();
        $id = $response->json('data.id');
        $schedule = $response->json('data.recurring_schedule_id');
        $this->postJson("/api/tasks/{$id}/complete")->assertOk();
        $this->deleteJson("/api/recurring-schedules/{$schedule}")->assertOk();
        $this->getJson('/api/tasks')->assertOk()->assertJsonCount(1, 'data.items');
        $this->assertDatabaseHas('tasks', ['id' => $id, 'status' => 'COMPLETED']);
        $this->assertDatabaseHas('recurring_schedules', ['id' => $schedule, 'active' => false]);
    }

    public function test_repeating_transactions_are_posted_only_when_due_and_never_duplicated(): void
    {
        $this->travelTo('2026-01-31 06:00:00');
        $user = User::factory()->create();
        Category::factory()->for($user)->create(['type' => 'expense', 'name' => 'Kos']);
        Sanctum::actingAs($user);
        $this->postJson('/api/transactions', ['type' => 'expense', 'amount' => 500000, 'category' => 'Kos', 'transaction_date' => '2026-01-31', 'recurrence' => 'monthly', 'timezone' => 'Asia/Jakarta'])->assertCreated();
        $this->assertDatabaseCount('transactions', 1);
        $this->travelTo('2026-03-31 06:00:00');
        $this->getJson('/api/transactions')->assertOk();
        $this->getJson('/api/financial/summary')->assertOk();
        $this->assertDatabaseCount('transactions', 3);
        $this->assertDatabaseHas('transactions', ['user_id' => $user->id, 'transaction_date' => '2026-02-28 00:00:00']);
        $this->assertDatabaseHas('transactions', ['user_id' => $user->id, 'transaction_date' => '2026-03-31 00:00:00']);
    }

    public function test_recurring_end_date_is_inclusive_and_a_future_first_task_can_be_saved(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/tasks', ['title' => 'Tiga hari', 'deadline' => '2026-11-20 23:59:00', 'occurrence_date' => '2026-11-20', 'recurrence' => 'daily', 'recurrence_until' => '2026-11-22'])->assertCreated();
        $this->assertDatabaseCount('tasks', 3);
        $this->postJson('/api/tasks', ['title' => 'Tahun depan', 'deadline' => '2027-11-20 23:59:00', 'occurrence_date' => '2027-11-20', 'recurrence' => 'weekly'])->assertCreated();
        $this->assertDatabaseHas('tasks', ['title' => 'Tahun depan', 'occurrence_date' => '2027-11-20 00:00:00']);
    }

    public function test_partial_payment_updates_remaining_balance_and_retries_do_not_duplicate_cash_flow(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $debt = Debt::factory()->for($user)->create(['amount' => 300000, 'status' => 'pending', 'type' => 'debt']);
        Sanctum::actingAs($user);
        $payload = ['amount' => 100000, 'payment_date' => '2026-11-19', 'record_transaction' => true, 'request_id' => 'c2c77c86-cf2e-431c-8b80-e786e3129109'];
        $this->postJson("/api/debts/{$debt->id}/pay", $payload)->assertOk()->assertJsonPath('data.remaining_amount', 200000)->assertJsonPath('data.paid_amount', 100000)->assertJsonPath('data.status', 'pending');
        $this->postJson("/api/debts/{$debt->id}/pay", $payload)->assertOk()->assertJsonPath('data.remaining_amount', 200000);
        $this->assertDatabaseCount('debt_payments', 1);
        $this->assertDatabaseCount('transactions', 1);
        $this->assertDatabaseHas('transactions', ['user_id' => $user->id, 'type' => 'expense', 'amount' => 100000]);
        $this->getJson('/api/debts')->assertOk()->assertJsonCount(1, 'data.items.0.payments');
        $this->postJson("/api/debts/{$debt->id}/pay", ['amount' => 200000, 'record_transaction' => false])->assertOk()->assertJsonPath('data.status', 'paid')->assertJsonPath('data.remaining_amount', 0);
        $this->assertDatabaseCount('transactions', 1);
    }

    public function test_overpayment_foreign_debt_and_foreign_schedule_cannot_change_data(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $debt = Debt::factory()->for($user)->create(['amount' => 100000, 'status' => 'pending']);
        $foreign = Debt::factory()->create(['amount' => 100000]);
        Sanctum::actingAs($user);
        $this->postJson("/api/debts/{$debt->id}/pay", ['amount' => 100001, 'record_transaction' => true])->assertUnprocessable()->assertJsonValidationErrors('amount');
        $this->postJson("/api/debts/{$foreign->id}/pay", ['amount' => 1])->assertForbidden();
        $this->assertDatabaseCount('debt_payments', 0);
        $this->assertDatabaseCount('transactions', 0);
        $other = User::factory()->create();
        $schedule = RecurringSchedule::create(['user_id' => $other->id, 'kind' => 'task', 'frequency' => 'daily', 'payload' => [], 'next_date' => '2026-11-20', 'anchor_day' => 20, 'active' => true]);
        $this->deleteJson("/api/recurring-schedules/{$schedule->id}")->assertNotFound();
        $this->assertDatabaseHas('recurring_schedules', ['id' => $schedule->id, 'active' => true]);
    }

    public function test_available_money_includes_opening_balance_and_prior_months_but_excludes_unreceived_income(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $user->forceFill(['opening_balance' => 500000, 'next_income_date' => '2026-11-30'])->save();
        Transaction::factory()->for($user)->create(['type' => 'income', 'amount' => 1000000, 'transaction_date' => '2026-10-01']);
        Transaction::factory()->for($user)->create(['type' => 'expense', 'amount' => 100000, 'transaction_date' => '2026-11-01']);
        Transaction::factory()->for($user)->create(['type' => 'income', 'amount' => 9000000, 'transaction_date' => '2026-12-01']);
        Debt::factory()->for($user)->create(['type' => 'debt', 'amount' => 300000, 'paid_amount' => 100000, 'status' => 'pending', 'due_date' => '2026-11-25']);
        Debt::factory()->for($user)->create(['type' => 'receivable', 'amount' => 999999, 'status' => 'pending', 'due_date' => '2026-11-25']);
        Category::factory()->for($user)->create(['type' => 'expense', 'name' => 'Langganan']);
        Sanctum::actingAs($user);
        $this->postJson('/api/transactions', ['type' => 'expense', 'amount' => 100000, 'category' => 'Langganan', 'transaction_date' => '2026-11-25', 'recurrence' => 'monthly'])->assertCreated();
        $this->getJson('/api/financial/summary')->assertOk()->assertJsonPath('data.balance', -100000)
            ->assertJsonPath('data.cash_balance', 1400000)->assertJsonPath('data.upcoming_obligations', 300000)
            ->assertJsonPath('data.available_balance', 1100000)->assertJsonPath('data.receivable', 999999);
    }

    public function test_financial_settings_are_private_and_reject_invalid_dates(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $this->putJson('/api/financial/settings', ['opening_balance' => 1])->assertUnauthorized();
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $this->putJson('/api/financial/settings', ['opening_balance' => 200000, 'next_income_date' => '2026-11-30'])->assertOk();
        $this->assertDatabaseHas('users', ['id' => $user->id, 'opening_balance' => 200000, 'next_income_date' => '2026-11-30 00:00:00']);
        $this->putJson('/api/financial/settings', ['opening_balance' => 999, 'next_income_date' => '2026-11-18'])->assertUnprocessable()->assertJsonValidationErrors('next_income_date');
        $this->assertDatabaseHas('users', ['id' => $user->id, 'opening_balance' => 200000]);
    }

    public function test_local_midnight_uses_the_current_local_day_for_money_and_payments(): void
    {
        $this->travelTo('2026-11-19 18:30:00');
        $user = User::factory()->create();
        Transaction::factory()->for($user)->create(['type' => 'income', 'amount' => 500000, 'transaction_date' => '2026-11-20']);
        $debt = Debt::factory()->for($user)->create(['type' => 'debt', 'amount' => 100000, 'status' => 'pending', 'due_date' => '2026-11-19']);
        Sanctum::actingAs($user);
        $this->getJson('/api/financial/summary')->assertOk()->assertJsonPath('data.cash_balance', 500000);
        $this->getJson('/api/debts')->assertOk()->assertJsonPath('data.items.0.status', 'overdue');
        $this->postJson("/api/debts/{$debt->id}/pay", ['amount' => 100000, 'payment_date' => '2026-11-20'])->assertOk()->assertJsonPath('data.status', 'paid');
        $this->assertDatabaseCount('debt_payments', 1);
    }

    public function test_editing_a_completed_task_preserves_its_original_completion_time(): void
    {
        $this->travelTo('2026-11-19 06:00:00');
        $user = User::factory()->create();
        $task = Task::factory()->for($user)->create(['status' => 'COMPLETED', 'progress' => 100, 'completed_at' => '2026-11-18 05:00:00']);
        Sanctum::actingAs($user);
        $this->putJson("/api/tasks/{$task->id}", ['title' => 'Judul dikoreksi', 'priority' => 'medium', 'status' => 'COMPLETED', 'progress' => 100])
            ->assertOk()->assertJsonPath('data.completed_at', '2026-11-18T05:00:00.000000Z');
        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'title' => 'Judul dikoreksi', 'completed_at' => '2026-11-18 05:00:00']);
    }
}
