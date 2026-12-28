<?php

namespace Tests\Unit\Policies;

use App\Models\Task;
use App\Models\User;
use App\Policies\TaskPolicy;
use Tests\TestCase;

class TaskPolicyTest extends TestCase
{
    /**
     * A basic unit test example.
     */
    public function test_owner_can_view_update_and_delete_task(): void
    {
        $user = new User;
        $user->id = 10;
        $task = new Task;
        $task->user_id = 10;
        $policy = new TaskPolicy;

        $this->assertTrue($policy->view($user, $task));
        $this->assertTrue($policy->update($user, $task));
        $this->assertTrue($policy->delete($user, $task));
    }

    public function test_non_owner_cannot_view_update_or_delete_task(): void
    {
        $user = new User;
        $user->id = 10;
        $task = new Task;
        $task->user_id = 20;
        $policy = new TaskPolicy;

        $this->assertFalse($policy->view($user, $task));
        $this->assertFalse($policy->update($user, $task));
        $this->assertFalse($policy->delete($user, $task));
    }
}
