<?php

namespace Tests\Feature\Api;

use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TaskStatusApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_progress_updates_status_and_creates_log(): void
    {
        $user = User::factory()->create();
        $task = Task::factory()->for($user)->create(['status' => 'TODO', 'progress' => 0]);
        Sanctum::actingAs($user);

        $this->postJson("/api/tasks/{$task->id}/progress", ['progress' => 60])
            ->assertOk()
            ->assertJsonPath('data.status', 'IN_PROGRESS')
            ->assertJsonPath('data.progress', 60);

        $this->assertDatabaseHas('task_logs', [
            'task_id' => $task->id,
            'action' => 'progress_updated',
        ]);
    }

    public function test_progress_100_completes_task_with_timestamp(): void
    {
        $this->travelTo('2026-09-02 10:00:00');
        $user = User::factory()->create();
        $task = Task::factory()->for($user)->create(['status' => 'IN_PROGRESS', 'progress' => 50]);
        Sanctum::actingAs($user);

        $this->postJson("/api/tasks/{$task->id}/progress", ['progress' => 100])
            ->assertOk()
            ->assertJsonPath('data.status', 'COMPLETED')
            ->assertJsonPath('data.progress', 100)
            ->assertJsonPath('data.completed_at', '2026-09-02T10:00:00.000000Z');

        $this->assertDatabaseHas('tasks', [
            'id' => $task->id,
            'status' => 'COMPLETED',
            'progress' => 100,
        ]);
    }

    public function test_complete_endpoint_is_idempotent(): void
    {
        $user = User::factory()->create();
        $task = Task::factory()->for($user)->create(['status' => 'IN_PROGRESS', 'progress' => 80]);
        Sanctum::actingAs($user);

        $this->postJson("/api/tasks/{$task->id}/complete")
            ->assertOk()
            ->assertJsonPath('data.status', 'COMPLETED')
            ->assertJsonPath('data.progress', 100);
        $this->postJson("/api/tasks/{$task->id}/complete")->assertOk();

        $this->assertDatabaseCount('task_logs', 1);
        $this->assertDatabaseHas('task_logs', ['task_id' => $task->id, 'action' => 'completed']);
    }

    public function test_today_and_overdue_are_derived_from_deadline_and_status(): void
    {
        $this->travelTo('2026-09-02 12:00:00');
        $user = User::factory()->create();
        $todayTask = Task::factory()->for($user)->create(['deadline' => '2026-09-02 17:00:00', 'status' => 'TODO']);
        $overdueTask = Task::factory()->for($user)->create(['deadline' => '2026-09-01 17:00:00', 'status' => 'IN_PROGRESS']);
        Task::factory()->for($user)->create(['deadline' => '2026-09-01 17:00:00', 'status' => 'COMPLETED', 'progress' => 100]);
        Task::factory()->for(User::factory()->create())->create(['deadline' => '2026-09-01 17:00:00', 'status' => 'TODO']);
        Sanctum::actingAs($user);

        $this->getJson('/api/tasks/today')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $todayTask->id)
            ->assertJsonPath('data.0.is_overdue', false);

        $this->getJson('/api/tasks/overdue')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $overdueTask->id)
            ->assertJsonPath('data.0.is_overdue', true);

        $this->assertDatabaseMissing('tasks', ['status' => 'OVERDUE']);
    }

    public function test_task_logs_are_visible_only_to_owner(): void
    {
        $owner = User::factory()->create();
        $task = Task::factory()->for($owner)->create();
        $task->logs()->create([
            'user_id' => $owner->id,
            'action' => 'updated',
            'old_value' => ['progress' => 0],
            'new_value' => ['progress' => 50],
        ]);

        Sanctum::actingAs($owner);
        $this->getJson("/api/tasks/{$task->id}/logs")
            ->assertOk()
            ->assertJsonPath('data.0.old_value.progress', 0)
            ->assertJsonPath('data.0.new_value.progress', 50);

        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/tasks/{$task->id}/logs")
            ->assertForbidden();
    }

    public function test_cancelled_task_rejects_progress_update(): void
    {
        $user = User::factory()->create();
        $task = Task::factory()->for($user)->create(['status' => 'CANCELLED']);
        Sanctum::actingAs($user);

        $this->postJson("/api/tasks/{$task->id}/progress", ['progress' => 50])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['progress']);

        $this->assertDatabaseMissing('task_logs', ['task_id' => $task->id]);
    }
}
