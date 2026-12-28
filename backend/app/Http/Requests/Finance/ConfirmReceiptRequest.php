<?php

namespace App\Http\Requests\Finance;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ConfirmReceiptRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'merchant' => ['required', 'string', 'max:255'], 'transaction_date' => ['required', 'date_format:Y-m-d'],
            'category' => ['required', 'string', Rule::exists('categories', 'name')->where(fn ($query) => $query->where('user_id', $this->user()->id)->where('type', 'expense'))],
            'items' => ['required', 'array', 'min:1', 'max:100'], 'items.*' => ['array:name,quantity,unit_price,total'],
            'items.*.name' => ['required', 'string', 'max:255'], 'items.*.quantity' => ['required', 'numeric', 'gt:0', 'max:1000000', 'decimal:0,3'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0', 'max:9999999999999.99', 'decimal:0,2'],
            'items.*.total' => ['required', 'numeric', 'min:0', 'max:9999999999999.99', 'decimal:0,2'],
            'tax' => ['required', 'numeric', 'min:0', 'max:9999999999999.99', 'decimal:0,2'],
            'service_fee' => ['required', 'numeric', 'min:0', 'max:9999999999999.99', 'decimal:0,2'],
            'discount' => ['required', 'numeric', 'min:0', 'max:9999999999999.99', 'decimal:0,2'],
            'rounding' => ['required', 'numeric', 'between:-100000,100000', 'decimal:0,2'],
            'total' => ['required', 'numeric', 'gt:0', 'max:9999999999999.99', 'decimal:0,2'],
        ];
    }
}
