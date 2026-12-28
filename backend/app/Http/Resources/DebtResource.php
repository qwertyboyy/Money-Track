<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DebtResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $isOverdue = $this->status === 'pending'
            && $this->due_date !== null
            && $this->due_date->toDateString() < now(config('services.gemini.timezone'))->toDateString();

        return [
            'id' => $this->id,
            'person_name' => $this->person_name,
            'type' => $this->type,
            'amount' => (float) $this->amount,
            'paid_amount' => (float) $this->paid_amount,
            'remaining_amount' => max(0, (float) $this->amount - (float) $this->paid_amount),
            'payments' => $this->whenLoaded('payments', fn () => $this->payments->map(fn ($payment) => [
                'id' => $payment->id, 'amount' => (float) $payment->amount, 'payment_date' => $payment->payment_date->toDateString(),
                'transaction_id' => $payment->transaction_id,
            ])->all()),
            'description' => $this->description,
            'due_date' => $this->due_date?->toDateString(),
            'status' => $isOverdue ? 'overdue' : $this->status,
            'created_at' => $this->created_at->toISOString(),
            'updated_at' => $this->updated_at->toISOString(),
        ];
    }
}
