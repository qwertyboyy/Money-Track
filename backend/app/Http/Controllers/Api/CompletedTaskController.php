<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\TaskResource;
use App\Models\Task;
use App\Services\TaskService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class CompletedTaskController extends Controller
{
    public function __invoke(Request $request, Task $task, TaskService $taskService): JsonResponse
    {
        Gate::authorize('update', $task);
        $task = $taskService->complete($request->user(), $task);

        return ApiResponse::success(
            TaskResource::make($task)->resolve(),
            'Task berhasil diselesaikan.',
        );
    }
}
