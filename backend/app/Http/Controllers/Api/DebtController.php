<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\ListDebtRequest;
use App\Http\Requests\Finance\PayDebtRequest;
use App\Http\Requests\Finance\StoreDebtRequest;
use App\Http\Requests\Finance\UpdateDebtRequest;
use App\Http\Resources\DebtResource;
use App\Models\Debt;
use App\Services\DebtPaymentService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class DebtController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(ListDebtRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', Debt::class);

        $debts = $request->user()->debts()->with('payments')
            ->when($request->validated('type'), fn ($query, string $type) => $query->where('type', $type))
            ->when($request->validated('status') === 'paid', fn ($query) => $query->where('status', 'paid'))
            ->when($request->validated('status') === 'overdue', fn ($query) => $query
                ->where('status', 'pending')
                ->whereDate('due_date', '<', today(config('services.gemini.timezone'))))
            ->when($request->validated('status') === 'pending', fn ($query) => $query
                ->where('status', 'pending')
                ->where(fn ($pending) => $pending->whereNull('due_date')->orWhereDate('due_date', '>=', today(config('services.gemini.timezone')))))
            ->orderByRaw('due_date IS NULL')
            ->orderBy('due_date')
            ->orderByDesc('id')
            ->paginate($request->integer('per_page', 20));

        return ApiResponse::success([
            'items' => DebtResource::collection(collect($debts->items()))->resolve(),
            'meta' => [
                'current_page' => $debts->currentPage(),
                'last_page' => $debts->lastPage(),
                'per_page' => $debts->perPage(),
                'total' => $debts->total(),
            ],
        ], 'Daftar hutang dan piutang berhasil diambil.');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreDebtRequest $request): JsonResponse
    {
        Gate::authorize('create', Debt::class);

        $debt = $request->user()->debts()->create($request->validated());

        return ApiResponse::success(
            DebtResource::make($debt)->resolve(),
            'Hutang atau piutang berhasil dicatat.',
            201,
        );
    }

    /**
     * Display the specified resource.
     */
    public function show(Debt $debt): JsonResponse
    {
        Gate::authorize('view', $debt);

        return ApiResponse::success(DebtResource::make($debt)->resolve());
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateDebtRequest $request, Debt $debt): JsonResponse
    {
        $debt->update($request->validated());

        return ApiResponse::success(
            DebtResource::make($debt->refresh())->resolve(),
            'Hutang atau piutang berhasil diperbarui.',
        );
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Debt $debt): JsonResponse
    {
        Gate::authorize('delete', $debt);
        $debt->delete();

        return ApiResponse::success(message: 'Hutang atau piutang berhasil dihapus.');
    }

    public function pay(PayDebtRequest $request, Debt $debt, DebtPaymentService $payments): JsonResponse
    {
        Gate::authorize('update', $debt);
        $debt = $payments->pay($request->user(), $debt, $request->validated());

        return ApiResponse::success(DebtResource::make($debt)->resolve(), 'Pembayaran berhasil dicatat.');
    }
}
