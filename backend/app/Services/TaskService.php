<?php

namespace App\Services;

use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class TaskService
{
    public function __construct(private RecurringService $recurring) {}

    /** @param array<string, mixed> $data */
    public function create(User $user, array $data): Task
    {
        return DB::transaction(function () use ($user, $data): Task {
            $data = $this->normalizeCompletion($data);
            if (($data['recurrence'] ?? 'none') !== 'none') {
                $schedule = $this->recurring->create($user, 'task', $data);

                return $user->tasks()->where('recurring_schedule_id', $schedule->id)->orderBy('deadline')->firstOrFail();
            }
            $data = Arr::except($data, ['recurrence', 'recurrence_until', 'timezone']);
            $task = $user->tasks()->create($data);
            $this->log($user, $task, 'created', null, $this->snapshot($task));

            return $task;
        });
    }

    /** @param array<string, mixed> $data */
    public function update(User $user, Task $task, array $data): Task
    {
        return DB::transaction(function () use ($user, $task, $data): Task {
            $before = $this->snapshot($task);
            $normalized = $this->normalizeCompletion($data);
            if ($task->status === 'COMPLETED' && $data['status'] === 'COMPLETED') {
                $normalized['completed_at'] = $task->completed_at;
            }
            $task->update($normalized);
            $task->refresh();
            $this->log($user, $task, 'updated', $before, $this->snapshot($task));

            return $task;
        });
    }

    public function updateProgress(User $user, Task $task, int $progress): Task
    {
        return DB::transaction(function () use ($user, $task, $progress): Task {
            $before = $this->snapshot($task);
            $attributes = match (true) {
                $progress === 100 => [
                    'progress' => 100,
                    'status' => 'COMPLETED',
                    'completed_at' => now(),
                ],
                $progress === 0 => [
                    'progress' => 0,
                    'status' => 'TODO',
                    'completed_at' => null,
                ],
                default => [
                    'progress' => $progress,
                    'status' => 'IN_PROGRESS',
                    'completed_at' => null,
                ],
            };

            $task->update($attributes);
            $task->refresh();
            $this->log($user, $task, 'progress_updated', $before, $this->snapshot($task));

            return $task;
        });
    }

    public function complete(User $user, Task $task): Task
    {
        return DB::transaction(function () use ($user, $task): Task {
            if ($task->status === 'COMPLETED') {
                return $task;
            }

            $before = $this->snapshot($task);
            $task->update([
                'status' => 'COMPLETED',
                'progress' => 100,
                'completed_at' => now(),
            ]);
            $task->refresh();
            $this->log($user, $task, 'completed', $before, $this->snapshot($task));

            return $task;
        });
    }

    /** @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    private function normalizeCompletion(array $data): array
    {
        $data['completed_at'] = $data['status'] === 'COMPLETED' ? now() : null;
        foreach (['deadline', 'remind_at'] as $field) {
            if (! empty($data[$field])) {
                $data[$field] = CarbonImmutable::parse($data[$field])->utc()->format('Y-m-d H:i:s');
            }
        }

        return $data;
    }

    /** @return array<string, mixed> */
    private function snapshot(Task $task): array
    {
        return Arr::only($task->getAttributes(), [
            'title',
            'description',
            'priority',
            'status',
            'progress',
            'deadline',
            'completed_at',
            'occurrence_date',
            'remind_at',
            'reminder_enabled',
            'all_day',
        ]);
    }

    /** @param array<string, mixed>|null $oldValue
     * @param  array<string, mixed>  $newValue
     */
    private function log(User $user, Task $task, string $action, ?array $oldValue, array $newValue): void
    {
        $task->logs()->create([
            'user_id' => $user->id,
            'action' => $action,
            'old_value' => $oldValue,
            'new_value' => $newValue,
        ]);
    }
}
