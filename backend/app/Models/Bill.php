<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['user_id', 'name', 'amount', 'frequency', 'start_date', 'reminder_time', 'timezone', 'reminder_enabled', 'active', 'notes'])]
class Bill extends Model
{
    use HasFactory;

    protected $attributes = ['frequency' => 'monthly', 'reminder_time' => '09:00', 'timezone' => 'Asia/Jakarta', 'reminder_enabled' => true, 'active' => true];

    public function payments(): HasMany
    {
        return $this->hasMany(BillPayment::class)->orderByDesc('due_date');
    }

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'start_date' => 'immutable_date', 'reminder_enabled' => 'boolean', 'active' => 'boolean'];
    }

    /** @return list<string> */
    public function dueDates(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $start = CarbonImmutable::parse($this->start_date->toDateString(), $this->timezone);
        $date = $start;
        $result = [];
        while ($date->toDateString() <= $to->toDateString()) {
            if ($date->toDateString() >= $from->toDateString()) {
                $result[] = $date->toDateString();
            }
            $date = match ($this->frequency) {
                'weekly' => $date->addWeek(),
                'yearly' => $date->startOfYear()->addYear()->month($start->month)->day(min($start->day, $date->startOfYear()->addYear()->month($start->month)->daysInMonth)),
                default => $date->startOfMonth()->addMonth()->day(min($start->day, $date->startOfMonth()->addMonth()->daysInMonth)),
            };
        }

        return $result;
    }
}
