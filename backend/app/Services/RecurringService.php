<?php

namespace App\Services;

use App\Models\RecurringSchedule;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class RecurringService
{
    /** @param array<string, mixed> $data */
    public function create(User $user, string $kind, array $data): RecurringSchedule
    {
        $timezone = $data['timezone'] ?? 'Asia/Jakarta';
        $date = CarbonImmutable::parse($kind === 'task' ? $data['occurrence_date'] : $data['transaction_date'], $timezone);
        $schedule = RecurringSchedule::create([
            'user_id' => $user->id, 'kind' => $kind, 'frequency' => $data['recurrence'],
            'payload' => Arr::except($data, ['recurrence', 'recurrence_until', 'timezone']),
            'next_date' => $date->toDateString(), 'end_date' => $data['recurrence_until'] ?? null,
            'anchor_day' => $date->day, 'timezone' => $timezone, 'active' => true,
        ]);
        $this->materialize($schedule->id);

        return $schedule;
    }

    public function sync(?User $user = null): void
    {
        RecurringSchedule::query()->where('active', true)
            ->when($user, fn ($query) => $query->where('user_id', $user->id))
            ->select('id')->chunkById(100, function ($rows): void {
                foreach ($rows as $row) {
                    $this->materialize($row->id);
                }
            });
    }

    public function nextDate(RecurringSchedule $schedule, CarbonImmutable $date): CarbonImmutable
    {
        return match ($schedule->frequency) {
            'daily' => $date->addDay(),
            'weekly' => $date->addWeek(),
            default => $date->startOfMonth()->addMonth()->day(min($schedule->anchor_day, $date->startOfMonth()->addMonth()->daysInMonth)),
        };
    }

    public function materialize(int $id): void
    {
        DB::transaction(function () use ($id): void {
            $schedule = RecurringSchedule::query()->lockForUpdate()->findOrFail($id);
            if (! $schedule->active) {
                return;
            }
            $today = CarbonImmutable::today($schedule->timezone);
            $horizon = $schedule->kind === 'task' ? $today->addDays(90)->max(CarbonImmutable::parse($schedule->payload['occurrence_date'], $schedule->timezone)) : $today;
            $date = CarbonImmutable::parse($schedule->next_date->toDateString(), $schedule->timezone);
            $end = $schedule->end_date ? CarbonImmutable::parse($schedule->end_date->toDateString(), $schedule->timezone) : null;
            while ($date->lessThanOrEqualTo($horizon) && (! $end || $date->lessThanOrEqualTo($end))) {
                $payload = $schedule->payload;
                if ($schedule->kind === 'task') {
                    $original = CarbonImmutable::parse($payload['deadline'])->setTimezone($schedule->timezone);
                    $deadline = $date->setTime($original->hour, $original->minute, $original->second);
                    $offset = ! empty($payload['remind_at'])
                        ? CarbonImmutable::parse($payload['deadline'])->getTimestamp() - CarbonImmutable::parse($payload['remind_at'])->getTimestamp() : null;
                    $task = Task::firstOrCreate(['recurring_schedule_id' => $id, 'occurrence_date' => $date->toDateString()],
                        Arr::except($payload, ['deadline', 'remind_at', 'occurrence_date']) + [
                            'user_id' => $schedule->user_id, 'deadline' => $deadline->utc(),
                            'remind_at' => $offset !== null ? $deadline->subSeconds($offset)->utc() : null,
                        ]);
                    if ($task->wasRecentlyCreated) {
                        $task->logs()->create(['user_id' => $schedule->user_id, 'action' => 'created', 'new_value' => $task->getAttributes()]);
                    }
                } else {
                    Transaction::firstOrCreate(['recurring_schedule_id' => $id, 'transaction_date' => $date->toDateString()],
                        Arr::except($payload, ['transaction_date']) + ['user_id' => $schedule->user_id]);
                }
                $date = $this->nextDate($schedule, $date);
            }
            $schedule->update(['next_date' => $date->toDateString(), 'active' => ! $end || $date->lessThanOrEqualTo($end)]);
        });
    }
}
