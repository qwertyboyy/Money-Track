<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Tasks\ListTaskRequest;
use App\Http\Resources\TaskResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class TodayTaskController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(ListTaskRequest $request): JsonResponse
    {
        $tasks = $request->user()->tasks()
            ->active()
            ->dueToday()
            ->when($request->validated('priority'), fn ($query, string $priority) => $query->where('priority', $priority))
            ->orderBy('deadline')
            ->orderByDesc('id')
            ->get();

        return ApiResponse::success(
            TaskResource::collection($tasks)->resolve(),
            'Task hari ini berhasil diambil.',
        );
    }
}
