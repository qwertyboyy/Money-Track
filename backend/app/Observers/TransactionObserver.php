<?php

namespace App\Observers;

use App\Mail\TransactionRecorded;
use App\Models\Transaction;
use Illuminate\Support\Facades\Mail;

class TransactionObserver
{
    public function created(Transaction $transaction): void
    {
        $this->notify($transaction, false);
    }

    public function updated(Transaction $transaction): void
    {
        if ($transaction->wasChanged(['type', 'amount', 'category', 'description', 'transaction_date', 'receipt_details'])) {
            $this->notify($transaction, true);
        }
    }

    private function notify(Transaction $transaction, bool $updated): void
    {
        if (! config('nara.transaction_emails.enabled')) {
            return;
        }
        $user = $transaction->user;
        $details = ['id' => $transaction->id, 'name' => $user->name,
            'type' => $transaction->type, 'amount' => $transaction->amount,
            'category' => $transaction->category, 'description' => $transaction->description,
            'transaction_date' => $transaction->transaction_date->toDateString(),
            'receipt' => $transaction->receipt_details, 'updated' => $updated];
        Mail::to($user->email)->queue((new TransactionRecorded($details))->afterCommit());
    }
}
