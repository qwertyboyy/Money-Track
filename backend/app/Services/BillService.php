<?php

namespace App\Services;

use App\Models\Bill;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BillService
{
    /** @param array<string, mixed> $data */
    public function pay(User $user, Bill $bill, array $data): Bill
    {
        return DB::transaction(function () use ($user, $bill, $data): Bill {
            $bill = Bill::where('user_id', $user->id)->lockForUpdate()->findOrFail($bill->id);
            $due = CarbonImmutable::parse($data['due_date'], $bill->timezone);
            if ($bill->dueDates($due, $due) === []) {
                throw ValidationException::withMessages(['due_date' => 'Tanggal ini bukan jadwal pembayaran tagihan.']);
            }
            if ($bill->payments()->whereDate('due_date', $data['due_date'])->exists()) {
                return $bill->load('payments');
            }
            $transaction = null;
            if ($data['record_transaction'] ?? true) {
                $category = $user->categories()->firstOrCreate(['type' => 'expense', 'name' => 'Tagihan']);
                $transaction = $user->transactions()->create([
                    'type' => 'expense', 'amount' => $data['amount'], 'category' => $category->name,
                    'description' => $bill->name, 'transaction_date' => $data['payment_date'],
                ]);
            }
            $bill->payments()->create([
                'due_date' => $data['due_date'], 'payment_date' => $data['payment_date'],
                'amount' => $data['amount'], 'transaction_id' => $transaction?->id,
            ]);

            return $bill->load('payments');
        });
    }

    public function outstandingTotal(User $user, CarbonImmutable $until): float
    {
        $total = 0.0;
        foreach (Bill::where('user_id', $user->id)->where('active', true)->whereNotNull('amount')->with('payments')->get() as $bill) {
            $paid = $bill->payments->map(fn ($payment) => $payment->due_date->toDateString())->all();
            foreach ($bill->dueDates($bill->start_date, $until) as $due) {
                if (! in_array($due, $paid, true)) {
                    $total += (float) $bill->amount;
                }
            }
        }

        return $total;
    }
}
