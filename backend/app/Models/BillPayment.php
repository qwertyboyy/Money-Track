<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['bill_id', 'transaction_id', 'due_date', 'payment_date', 'amount'])]
class BillPayment extends Model
{
    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'due_date' => 'immutable_date', 'payment_date' => 'immutable_date'];
    }
}
