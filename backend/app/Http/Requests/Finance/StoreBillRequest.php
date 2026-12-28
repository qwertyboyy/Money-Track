<?php

namespace App\Http\Requests\Finance;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreBillRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'amount' => ['nullable', 'numeric', 'gt:0', 'decimal:0,2', 'max:9999999999999.99'],
            'frequency' => ['sometimes', Rule::in(['weekly', 'monthly', 'yearly'])],
            'start_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:'.today()->addYears(5)->toDateString()],
            'reminder_time' => ['sometimes', 'date_format:H:i'],
            'timezone' => ['sometimes', 'timezone'],
            'reminder_enabled' => ['sometimes', 'boolean'],
            'active' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return ['name.required' => 'Isi nama tagihan.', 'amount.gt' => 'Jumlah uang harus lebih dari nol.', 'start_date.required' => 'Pilih tanggal pembayaran pertama.', 'reminder_time.date_format' => 'Gunakan jam seperti 09:00 atau 18:30.'];
    }
}
