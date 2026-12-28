<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TaskResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $isOverdue = $this->deadline !== null
            && $this->deadline->isPast()
            && ! in_array($this->status, ['COMPLETED', 'CANCELLED'], true);

        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'priority' => $this->priority,
            'status' => $this->status,
            'progress' => $this->progress,
            'deadline' => $this->deadline?->toISOString(),
            'schedule_date' => $this->occurrence_date?->toDateString() ?? $this->deadline?->toDateString(),
            'all_day' => $this->all_day,
            'remind_at' => $this->remind_at?->toISOString(),
            'reminder_enabled' => $this->reminder_enabled,
            'recurring_schedule_id' => $this->recurring_schedule_id,
            'completed_at' => $this->completed_at?->toISOString(),
            'is_overdue' => $isOverdue,
            'created_at' => $this->created_at->toISOString(),
            'updated_at' => $this->updated_at->toISOString(),
        ];
    }
}
