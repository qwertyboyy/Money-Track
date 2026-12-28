<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Tasks\UpdateTaskProgressRequest;
use App\Http\Resources\TaskResource;
use App\Models\Task;
use App\Services\TaskService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class TaskProgressController extends Controller
{
    public function __invoke(
        UpdateTaskProgressRequest $request,
        Task $task,
        TaskService $taskService,
    ): JsonResponse {
        $task = $taskService->updateProgress($request->user(), $task, $request->integer('progress'));

        return ApiResponse::success(
            TaskResource::make($task)->resolve(),
            'Progress task berhasil diperbarui.',
        );
    }
}
