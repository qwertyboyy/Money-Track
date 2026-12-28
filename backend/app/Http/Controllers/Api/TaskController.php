<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Tasks\ListTaskRequest;
use App\Http\Requests\Tasks\StoreTaskRequest;
use App\Http\Requests\Tasks\UpdateTaskRequest;
use App\Http\Resources\TaskResource;
use App\Models\Task;
use App\Services\RecurringService;
use App\Services\TaskService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class TaskController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(ListTaskRequest $request, RecurringService $recurring): JsonResponse
    {
        Gate::authorize('viewAny', Task::class);
        $recurring->sync($request->user());

        $tasks = $request->user()->tasks()
            ->when($request->boolean('undated'), fn ($query) => $query->whereNull('deadline'))
            ->when($request->validated('date_from'), fn ($query, $date) => $query->whereRaw('DATE(COALESCE(occurrence_date, deadline)) >= ?', [$date]))
            ->when($request->validated('date_to'), fn ($query, $date) => $query->whereRaw('DATE(COALESCE(occurrence_date, deadline)) <= ?', [$date]))
            ->when($request->validated('status'), fn ($query, string $status) => $query->where('status', $status))
            ->when($request->validated('priority'), fn ($query, string $priority) => $query->where('priority', $priority))
            ->orderByRaw('deadline IS NULL')
            ->orderBy('deadline')
            ->orderByDesc('id')
            ->paginate($request->integer('per_page', 20));

        return ApiResponse::success([
            'items' => TaskResource::collection(collect($tasks->items()))->resolve(),
            'meta' => [
                'current_page' => $tasks->currentPage(),
                'last_page' => $tasks->lastPage(),
                'per_page' => $tasks->perPage(),
                'total' => $tasks->total(),
            ],
        ], 'Daftar task berhasil diambil.');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreTaskRequest $request, TaskService $taskService): JsonResponse
    {
        Gate::authorize('create', Task::class);
        $task = $taskService->create($request->user(), $request->validated());

        return ApiResponse::success(
            TaskResource::make($task)->resolve(),
            'Task berhasil dibuat.',
            201,
        );
    }

    /**
     * Display the specified resource.
     */
    public function show(Task $task): JsonResponse
    {
        Gate::authorize('view', $task);

        return ApiResponse::success(
            TaskResource::make($task)->resolve(),
            'Detail task berhasil diambil.',
        );
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateTaskRequest $request, Task $task, TaskService $taskService): JsonResponse
    {
        $task = $taskService->update($request->user(), $task, $request->validated());

        return ApiResponse::success(
            TaskResource::make($task)->resolve(),
            'Task berhasil diperbarui.',
        );
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Task $task): JsonResponse
    {
        Gate::authorize('delete', $task);
        $task->delete();

        return ApiResponse::success(message: 'Task berhasil dihapus.');
    }
}
