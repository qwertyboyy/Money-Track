<?php

namespace App\Http\Requests\Tasks;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreTaskRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'priority' => ['required', Rule::in(['low', 'medium', 'high'])],
            'status' => ['required', Rule::in(['TODO', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])],
            'progress' => ['required', 'integer', 'min:0', 'max:100'],
            'deadline' => ['nullable', 'date', Rule::requiredIf(fn () => in_array($this->input('recurrence'), ['daily', 'weekly', 'monthly'], true))],
            'occurrence_date' => ['nullable', 'date_format:Y-m-d', Rule::requiredIf(fn () => in_array($this->input('recurrence'), ['daily', 'weekly', 'monthly'], true))],
            'recurrence' => ['sometimes', Rule::in(['none', 'daily', 'weekly', 'monthly'])],
            'recurrence_until' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:occurrence_date'],
            'timezone' => ['sometimes', 'timezone'],
            'all_day' => ['sometimes', 'boolean'],
            'reminder_enabled' => ['nullable', 'boolean'],
            'remind_at' => ['nullable', 'date', 'required_if:reminder_enabled,true', 'before_or_equal:deadline'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'recurrence' => $this->input('recurrence', 'none'),
            'priority' => $this->input('priority', 'medium'),
            'status' => $this->input('status', 'TODO'),
            'progress' => $this->input('progress', 0),
        ]);
    }

    /** @return array<callable(Validator): void> */
    public function after(): array
    {
        return [fn (Validator $validator) => $this->validateStatusProgress($validator)];
    }

    private function validateStatusProgress(Validator $validator): void
    {
        $status = $this->input('status');
        $progress = $this->integer('progress');

        if ($status === 'TODO' && $progress !== 0) {
            $validator->errors()->add('progress', 'Progress task TODO harus 0.');
        }

        if ($status === 'COMPLETED' && $progress !== 100) {
            $validator->errors()->add('progress', 'Progress task selesai harus 100.');
        }

        if ($status === 'IN_PROGRESS' && $progress === 100) {
            $validator->errors()->add('progress', 'Gunakan status COMPLETED untuk progress 100.');
        }
    }
}
