<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class AdRewardFactory extends Factory
{
    public function definition(): array
    {
        return ['user_id' => User::factory(), 'period_start' => now(config('nara.timezone'))->startOfWeek()->toDateString(), 'credits' => 1, 'expires_at' => now()->addHour()];
    }
}
