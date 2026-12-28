<?php

namespace App\Http\Requests\Finance;

use Illuminate\Foundation\Http\FormRequest;

class ScanReceiptRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return ['photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:6144', 'dimensions:max_width=8192,max_height=8192']];
    }

    public function messages(): array
    {
        return ['photo.required' => 'Pilih atau ambil foto struk terlebih dahulu.',
            'photo.image' => 'File harus berupa foto struk.', 'photo.mimes' => 'Gunakan foto JPG, PNG, atau WebP.',
            'photo.max' => 'Foto struk maksimal 6 MB.', 'photo.dimensions' => 'Resolusi foto struk terlalu besar.'];
    }
}
