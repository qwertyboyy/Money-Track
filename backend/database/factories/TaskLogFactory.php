<?php

namespace Database\Factories;

use App\Models\Task;
use App\Models\TaskLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TaskLog>
 */
class TaskLogFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'task_id' => Task::factory(),
            'user_id' => User::factory(),
            'action' => fake()->randomElement(['created', 'updated', 'completed']),
            'old_value' => null,
            'new_value' => fake()->optional()->text(100),
        ];
    }
}
