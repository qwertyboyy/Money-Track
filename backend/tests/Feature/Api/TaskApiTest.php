<?php

namespace Tests\Feature\Api;

use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TaskApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_valid_payload_creates_task_and_log_and_returns_201(): void
    {
        $this->travelTo(now()->setDate(2026, 9, 2)->startOfDay());
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/tasks', [
            'title' => 'Membuat laporan kegiatan',
            'description' => 'Susun laporan bulanan',
            'priority' => 'high',
            'deadline' => '2026-09-03 17:00:00',
        ])->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'TODO')
            ->assertJsonPath('data.progress', 0)
            ->assertJsonPath('data.is_overdue', false);

        $this->assertDatabaseHas('tasks', [
            'user_id' => $user->id,
            'title' => 'Membuat laporan kegiatan',
            'priority' => 'high',
            'status' => 'TODO',
            'progress' => 0,
        ]);
        $this->assertDatabaseHas('task_logs', [
            'user_id' => $user->id,
            'action' => 'created',
        ]);
    }

    public function test_rejects_invalid_status_progress_combination(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/tasks', [
            'title' => 'Task tidak konsisten',
            'priority' => 'medium',
            'status' => 'COMPLETED',
            'progress' => 50,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['progress']);

        $this->assertDatabaseCount('tasks', 0);
        $this->assertDatabaseCount('task_logs', 0);
    }

    public function test_index_filters_tasks_and_excludes_other_users_data(): void
    {
        $user = User::factory()->create();
        Task::factory()->for($user)->create(['priority' => 'high', 'status' => 'TODO']);
        Task::factory()->for($user)->create(['priority' => 'low', 'status' => 'TODO']);
        Task::factory()->for(User::factory()->create())->create(['priority' => 'high', 'status' => 'TODO']);
        Sanctum::actingAs($user);

        $this->getJson('/api/tasks?status=TODO&priority=high')
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.items.0.priority', 'high');
    }

    public function test_owner_can_view_update_and_delete_task(): void
    {
        $user = User::factory()->create();
        $task = Task::factory()->for($user)->create();
        Sanctum::actingAs($user);

        $this->getJson("/api/tasks/{$task->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $task->id);

        $this->putJson("/api/tasks/{$task->id}", [
            'title' => 'Task diperbarui',
            'description' => null,
            'priority' => 'high',
            'status' => 'IN_PROGRESS',
            'progress' => 40,
            'deadline' => '2026-09-10 12:00:00',
        ])->assertOk()
            ->assertJsonPath('data.title', 'Task diperbarui')
            ->assertJsonPath('data.progress', 40);

        $this->assertDatabaseHas('task_logs', ['task_id' => $task->id, 'action' => 'updated']);

        $this->deleteJson("/api/tasks/{$task->id}")->assertOk();

        $this->assertDatabaseMissing('tasks', ['id' => $task->id]);
        $this->assertDatabaseMissing('task_logs', ['task_id' => $task->id]);
    }

    public function test_returns_403_when_accessing_another_users_task(): void
    {
        $user = User::factory()->create();
        $task = Task::factory()->for(User::factory()->create())->create();
        Sanctum::actingAs($user);

        $this->getJson("/api/tasks/{$task->id}")
            ->assertForbidden()
            ->assertJsonPath('success', false);
    }
}
