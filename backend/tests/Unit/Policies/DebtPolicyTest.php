<?php

namespace Tests\Unit\Policies;

use App\Models\Debt;
use App\Models\User;
use App\Policies\DebtPolicy;
use Tests\TestCase;

class DebtPolicyTest extends TestCase
{
    /**
     * A basic unit test example.
     */
    public function test_owner_can_view_update_and_delete_debt(): void
    {
        $user = new User;
        $user->id = 10;
        $debt = new Debt;
        $debt->user_id = 10;
        $policy = new DebtPolicy;

        $this->assertTrue($policy->view($user, $debt));
        $this->assertTrue($policy->update($user, $debt));
        $this->assertTrue($policy->delete($user, $debt));
    }

    public function test_non_owner_cannot_view_update_or_delete_debt(): void
    {
        $user = new User;
        $user->id = 10;
        $debt = new Debt;
        $debt->user_id = 20;
        $policy = new DebtPolicy;

        $this->assertFalse($policy->view($user, $debt));
        $this->assertFalse($policy->update($user, $debt));
        $this->assertFalse($policy->delete($user, $debt));
    }
}
