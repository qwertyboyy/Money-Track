<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class BillFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(), 'name' => 'Internet rumah', 'amount' => 300000,
            'frequency' => 'monthly', 'start_date' => '2026-11-01', 'reminder_time' => '09:00',
            'timezone' => 'Asia/Jakarta', 'reminder_enabled' => true, 'active' => true,
        ];
    }
}
