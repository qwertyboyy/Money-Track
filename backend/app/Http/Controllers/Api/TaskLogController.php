<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\TaskLogResource;
use App\Models\Task;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class TaskLogController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(Task $task): JsonResponse
    {
        Gate::authorize('view', $task);

        $logs = $task->logs()->oldest('created_at')->oldest('id')->get();

        return ApiResponse::success(
            TaskLogResource::collection($logs)->resolve(),
            'Riwayat task berhasil diambil.',
        );
    }
}
