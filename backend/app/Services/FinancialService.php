<?php

namespace App\Services;

use App\Models\RecurringSchedule;
use App\Models\User;
use Carbon\CarbonImmutable;

class FinancialService
{
    public function __construct(private RecurringService $recurring, private BillService $bills) {}

    /** @return array<string, mixed> */
    public function summary(User $user, ?string $dateFrom = null, ?string $dateTo = null): array
    {
        $this->recurring->sync($user);
        $timezone = config('services.gemini.timezone', 'Asia/Jakarta');
        $from = $dateFrom ? CarbonImmutable::parse($dateFrom)->startOfDay() : CarbonImmutable::now($timezone)->startOfMonth();
        $to = $dateTo ? CarbonImmutable::parse($dateTo)->endOfDay() : CarbonImmutable::now($timezone)->endOfMonth();
        $totals = $user->transactions()->whereDate('transaction_date', '>=', $from->toDateString())->whereDate('transaction_date', '<=', $to->toDateString())
            ->selectRaw("SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income")
            ->selectRaw("SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense")->first();
        $debts = $user->debts()->where('status', 'pending')
            ->selectRaw("SUM(CASE WHEN type = 'debt' THEN amount - paid_amount ELSE 0 END) as debt")
            ->selectRaw("SUM(CASE WHEN type = 'receivable' THEN amount - paid_amount ELSE 0 END) as receivable")->first();
        $today = CarbonImmutable::today($timezone);
        $horizon = $user->next_income_date && $user->next_income_date->toDateString() > $today->toDateString()
            ? CarbonImmutable::parse($user->next_income_date)->startOfDay() : $today->addDays(30);
        $cash = (float) $user->opening_balance + (float) $user->transactions()->whereDate('transaction_date', '<=', $today->toDateString())
            ->selectRaw("SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END) as total")->value('total');
        $dueDebts = (float) $user->debts()->where('status', 'pending')->where('type', 'debt')
            ->whereDate('due_date', '<=', $horizon->toDateString())->selectRaw('SUM(amount - paid_amount) as total')->value('total');
        $scheduled = 0;
        foreach (RecurringSchedule::where('user_id', $user->id)->where('kind', 'transaction')->where('active', true)->get() as $schedule) {
            if (($schedule->payload['type'] ?? '') !== 'expense') {
                continue;
            }
            $date = CarbonImmutable::parse($schedule->next_date->toDateString());
            while ($date->lessThanOrEqualTo($horizon) && (! $schedule->end_date || $date->lessThanOrEqualTo($schedule->end_date))) {
                $scheduled += (float) $schedule->payload['amount'];
                $date = $this->recurring->nextDate($schedule, $date);
            }
        }
        $futureExpenses = (float) $user->transactions()->where('type', 'expense')
            ->whereDate('transaction_date', '>', $today->toDateString())->whereDate('transaction_date', '<=', $horizon->toDateString())->sum('amount');
        $billTotal = $this->bills->outstandingTotal($user, $horizon);
        $income = (float) ($totals?->income ?? 0);
        $expense = (float) ($totals?->expense ?? 0);

        return [
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'income' => $income, 'expense' => $expense, 'balance' => $income - $expense,
            'debt' => (float) ($debts?->debt ?? 0), 'receivable' => (float) ($debts?->receivable ?? 0),
            'opening_balance' => (float) $user->opening_balance, 'cash_balance' => $cash,
            'upcoming_obligations' => $dueDebts + $scheduled + $futureExpenses + $billTotal,
            'available_balance' => $cash - $dueDebts - $scheduled - $futureExpenses - $billTotal,
            'obligation_details' => ['bills' => $billTotal, 'debts' => $dueDebts, 'recurring_expenses' => $scheduled, 'future_expenses' => $futureExpenses],
            'available_until' => $horizon->toDateString(), 'next_income_date' => $user->next_income_date?->toDateString(),
        ];
    }
}
