<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class AiUsageFactory extends Factory
{
    public function definition(): array
    {
        return ['user_id' => User::factory(), 'period_start' => now(config('nara.timezone'))->startOfWeek()->toDateString(), 'kind' => 'chat', 'funding' => 'free', 'status' => 'succeeded'];
    }
}
