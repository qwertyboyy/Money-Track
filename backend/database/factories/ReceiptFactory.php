<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class ReceiptFactory extends Factory
{
    public function definition(): array
    {
        return ['user_id' => User::factory(), 'photo_path' => 'receipts/example.jpg', 'extracted' => ['merchant' => 'Toko NARA', 'transaction_date' => now()->toDateString(), 'items' => [['name' => 'Beras', 'quantity' => 2, 'unit_price' => 15000, 'total' => 30000]], 'tax' => 0, 'service_fee' => 0, 'discount' => 0, 'rounding' => 0, 'total' => 30000, 'warnings' => []]];
    }
}
