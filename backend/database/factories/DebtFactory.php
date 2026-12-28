<?php

namespace Database\Factories;

use App\Models\Debt;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Debt>
 */
class DebtFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'person_name' => fake()->name(),
            'type' => fake()->randomElement(['debt', 'receivable']),
            'amount' => fake()->numberBetween(10000, 10000000),
            'description' => fake()->optional()->sentence(),
            'due_date' => fake()->optional()->dateTimeBetween('now', '+3 months'),
            'status' => 'pending',
        ];
    }
}
