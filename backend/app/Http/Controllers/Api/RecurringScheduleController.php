<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\RecurringSchedule;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RecurringScheduleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $schedules = RecurringSchedule::where('user_id', $request->user()->id)->where('active', true)->orderBy('next_date')->orderBy('id')->get();

        return ApiResponse::success($schedules);
    }

    public function destroy(Request $request, int $schedule): JsonResponse
    {
        DB::transaction(function () use ($request, $schedule): void {
            $entry = RecurringSchedule::where('user_id', $request->user()->id)->lockForUpdate()->findOrFail($schedule);
            $entry->update(['active' => false]);
            if ($entry->kind === 'task') {
                $request->user()->tasks()->where('recurring_schedule_id', $entry->id)
                    ->whereDate('occurrence_date', '>', today($entry->timezone)->toDateString())->active()->delete();
            }
        });

        return ApiResponse::success(message: 'Pengulangan dihentikan. Riwayat tetap tersimpan.');
    }
}
