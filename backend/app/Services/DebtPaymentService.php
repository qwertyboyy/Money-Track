<?php

namespace App\Services;

use App\Models\Debt;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DebtPaymentService
{
    /** @param array<string, mixed> $data */
    public function pay(User $user, Debt $debt, array $data): Debt
    {
        return DB::transaction(function () use ($user, $debt, $data): Debt {
            $debt = $user->debts()->lockForUpdate()->findOrFail($debt->id);
            if (! empty($data['request_id']) && $debt->payments()->where('request_id', $data['request_id'])->exists()) {
                return $debt->load('payments');
            }
            $remaining = (int) round((float) $debt->amount * 100) - (int) round((float) $debt->paid_amount * 100);
            if ($debt->status === 'paid') {
                if (! isset($data['amount'])) {
                    return $debt->load('payments');
                }
                throw ValidationException::withMessages(['amount' => 'Catatan ini sudah lunas.']);
            }
            $cents = isset($data['amount']) ? (int) round((float) $data['amount'] * 100) : $remaining;
            if ($cents <= 0 || $cents > $remaining) {
                throw ValidationException::withMessages(['amount' => 'Pembayaran harus lebih dari nol dan tidak melebihi sisa hutang.']);
            }
            $date = $data['payment_date'] ?? today()->toDateString();
            $transaction = null;
            if ($data['record_transaction'] ?? false) {
                $type = $debt->type === 'debt' ? 'expense' : 'income';
                $category = $user->categories()->firstOrCreate(['type' => $type, 'name' => $type === 'expense' ? 'Pembayaran hutang' : 'Penerimaan piutang']);
                $transaction = $user->transactions()->create(['type' => $type, 'amount' => $cents / 100,
                    'category' => $category->name, 'description' => 'Pembayaran: '.$debt->person_name, 'transaction_date' => $date]);
            }
            $debt->payments()->create(['amount' => $cents / 100, 'payment_date' => $date,
                'transaction_id' => $transaction?->id, 'request_id' => $data['request_id'] ?? null]);
            $debt->update(['paid_amount' => ((int) round((float) $debt->paid_amount * 100) + $cents) / 100,
                'status' => $cents === $remaining ? 'paid' : 'pending']);

            return $debt->refresh()->load('payments');
        });
    }
}
