<?php

namespace App\Http\Resources;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BillResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $today = CarbonImmutable::today($this->timezone);
        $requestedMonth = $request->query('month');
        $selectedMonth = is_string($requestedMonth) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $requestedMonth) ? $requestedMonth : $today->format('Y-m');
        $month = CarbonImmutable::parse($selectedMonth.'-01', $this->timezone);
        $upcoming = $this->resource->dueDates($today, $today->addYears(2)->max($this->start_date->addYear()));

        return [
            'id' => $this->id, 'name' => $this->name, 'amount' => $this->amount !== null ? (float) $this->amount : null,
            'frequency' => $this->frequency, 'start_date' => $this->start_date->toDateString(),
            'reminder_time' => $this->reminder_time, 'timezone' => $this->timezone,
            'reminder_enabled' => $this->reminder_enabled, 'active' => $this->active, 'notes' => $this->notes,
            'due_dates' => $this->resource->dueDates($month, $month->endOfMonth()),
            'upcoming_dates' => array_slice($upcoming, 0, 12),
            'reminders' => array_map(fn ($date) => ['date' => $date, 'at' => CarbonImmutable::parse($date.' '.$this->reminder_time, $this->timezone)->toISOString()], array_slice($upcoming, 0, 12)),
            'payments' => $this->whenLoaded('payments', fn () => $this->payments->map(fn ($payment) => [
                'id' => $payment->id, 'due_date' => $payment->due_date->toDateString(),
                'payment_date' => $payment->payment_date->toDateString(),
                'amount' => (float) $payment->amount, 'transaction_id' => $payment->transaction_id,
            ])->all()),
        ];
    }
}
