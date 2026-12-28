<?php

namespace Tests\Unit\Policies;

use App\Models\Transaction;
use App\Models\User;
use App\Policies\TransactionPolicy;
use Tests\TestCase;

class TransactionPolicyTest extends TestCase
{
    /**
     * A basic unit test example.
     */
    public function test_owner_can_view_update_and_delete_transaction(): void
    {
        $user = new User;
        $user->id = 10;
        $transaction = new Transaction;
        $transaction->user_id = 10;
        $policy = new TransactionPolicy;

        $this->assertTrue($policy->view($user, $transaction));
        $this->assertTrue($policy->update($user, $transaction));
        $this->assertTrue($policy->delete($user, $transaction));
    }

    public function test_non_owner_cannot_view_update_or_delete_transaction(): void
    {
        $user = new User;
        $user->id = 10;
        $transaction = new Transaction;
        $transaction->user_id = 20;
        $policy = new TransactionPolicy;

        $this->assertFalse($policy->view($user, $transaction));
        $this->assertFalse($policy->update($user, $transaction));
        $this->assertFalse($policy->delete($user, $transaction));
    }
}
