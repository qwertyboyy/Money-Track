<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class SubscriptionFactory extends Factory
{
    public function definition(): array
    {
        return ['user_id' => User::factory(), 'product_id' => 'nara_pro_monthly', 'purchase_token' => fake()->uuid(), 'token_hash' => hash('sha256', fake()->uuid()), 'state' => 'SUBSCRIPTION_STATE_ACTIVE', 'expires_at' => now()->addMonth(), 'verified_at' => now()];
    }
}
