<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['debt_id', 'transaction_id', 'amount', 'payment_date', 'request_id'])]
class DebtPayment extends Model
{
    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'payment_date' => 'date'];
    }
}
