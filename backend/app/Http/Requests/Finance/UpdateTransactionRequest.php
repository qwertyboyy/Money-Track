<?php

namespace App\Http\Requests\Finance;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateTransactionRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('transaction')) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'type' => ['required', Rule::in(['income', 'expense'])],
            'amount' => ['required', 'numeric', 'gt:0', 'decimal:0,2'],
            'category' => [
                'required',
                'string',
                'max:255',
                Rule::exists('categories', 'name')->where(fn ($query) => $query
                    ->where('user_id', $this->user()->id)
                    ->where('type', $this->input('type'))),
            ],
            'description' => ['nullable', 'string', 'max:2000'],
            'transaction_date' => ['required', 'date'],
        ];
    }
}
