<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\ListTransactionRequest;
use App\Http\Requests\Finance\StoreTransactionRequest;
use App\Http\Requests\Finance\UpdateTransactionRequest;
use App\Http\Resources\TransactionResource;
use App\Models\Transaction;
use App\Services\RecurringService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class TransactionController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(ListTransactionRequest $request, RecurringService $recurring): JsonResponse
    {
        Gate::authorize('viewAny', Transaction::class);
        $recurring->sync($request->user());

        $transactions = $request->user()->transactions()
            ->when($request->validated('type'), fn ($query, string $type) => $query->where('type', $type))
            ->when($request->validated('date_from'), fn ($query, string $date) => $query->whereDate('transaction_date', '>=', $date))
            ->when($request->validated('date_to'), fn ($query, string $date) => $query->whereDate('transaction_date', '<=', $date))
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->paginate($request->integer('per_page', 20));

        return ApiResponse::success([
            'items' => TransactionResource::collection(collect($transactions->items()))->resolve(),
            'meta' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'per_page' => $transactions->perPage(),
                'total' => $transactions->total(),
            ],
        ], 'Riwayat transaksi berhasil diambil.');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreTransactionRequest $request, RecurringService $recurring): JsonResponse
    {
        Gate::authorize('create', Transaction::class);

        $data = $request->validated();
        if (($data['recurrence'] ?? 'none') !== 'none') {
            $schedule = DB::transaction(fn () => $recurring->create($request->user(), 'transaction', $data));

            return ApiResponse::success(['recurring_schedule_id' => $schedule->id], 'Transaksi berulang dijadwalkan.', 201);
        }
        $transaction = $request->user()->transactions()->create(Arr::except($data, ['recurrence', 'recurrence_until', 'timezone']));

        return ApiResponse::success(
            TransactionResource::make($transaction)->resolve(),
            'Transaksi berhasil dicatat.',
            201,
        );
    }

    /**
     * Display the specified resource.
     */
    public function show(Transaction $transaction): JsonResponse
    {
        Gate::authorize('view', $transaction);

        return ApiResponse::success(
            TransactionResource::make($transaction)->resolve(),
            'Detail transaksi berhasil diambil.',
        );
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateTransactionRequest $request, Transaction $transaction): JsonResponse
    {
        if ($transaction->receipt_details !== null && ($request->validated('type') !== 'expense'
            || (int) round((float) $request->validated('amount') * 100) !== (int) round((float) $transaction->amount * 100))) {
            throw ValidationException::withMessages([
                'amount' => 'Nominal transaksi struk harus tetap sesuai dengan rincian barangnya.',
            ]);
        }
        $transaction->update($request->validated());

        return ApiResponse::success(
            TransactionResource::make($transaction->refresh())->resolve(),
            'Transaksi berhasil diperbarui.',
        );
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Transaction $transaction): JsonResponse
    {
        Gate::authorize('delete', $transaction);
        $transaction->delete();

        return ApiResponse::success(message: 'Transaksi berhasil dihapus.');
    }
}
