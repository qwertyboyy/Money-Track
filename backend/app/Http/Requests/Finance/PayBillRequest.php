<?php

namespace App\Http\Requests\Finance;

use Illuminate\Foundation\Http\FormRequest;

class PayBillRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'due_date' => ['required', 'date_format:Y-m-d'],
            'payment_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.today(config('services.gemini.timezone'))->toDateString()],
            'amount' => ['required', 'numeric', 'gt:0', 'decimal:0,2', 'max:9999999999999.99'],
            'record_transaction' => ['sometimes', 'boolean'],
        ];
    }
}
