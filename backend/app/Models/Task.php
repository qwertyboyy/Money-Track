<?php

namespace App\Models;

use Database\Factories\TaskFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['user_id', 'title', 'description', 'priority', 'status', 'progress', 'deadline', 'completed_at', 'occurrence_date', 'recurring_schedule_id', 'remind_at', 'reminder_enabled', 'all_day'])]
class Task extends Model
{
    /** @use HasFactory<TaskFactory> */
    use HasFactory;

    protected $attributes = [
        'priority' => 'medium',
        'status' => 'TODO',
        'progress' => 0,
        'all_day' => true,
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function logs(): HasMany
    {
        return $this->hasMany(TaskLog::class);
    }

    #[Scope]
    protected function active(Builder $query): Builder
    {
        return $query->whereNotIn('status', ['COMPLETED', 'CANCELLED']);
    }

    #[Scope]
    protected function dueToday(Builder $query): Builder
    {
        return $query->whereBetween('deadline', [today()->startOfDay(), today()->endOfDay()]);
    }

    #[Scope]
    protected function overdue(Builder $query): Builder
    {
        return $query->active()->where('deadline', '<', now());
    }

    protected function casts(): array
    {
        return [
            'progress' => 'integer',
            'deadline' => 'datetime',
            'completed_at' => 'datetime',
            'remind_at' => 'datetime',
            'reminder_enabled' => 'boolean',
            'all_day' => 'boolean',
            'occurrence_date' => 'date',
        ];
    }
}
