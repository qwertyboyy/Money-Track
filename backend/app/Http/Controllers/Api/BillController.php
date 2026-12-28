<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\PayBillRequest;
use App\Http\Requests\Finance\StoreBillRequest;
use App\Http\Resources\BillResource;
use App\Models\Bill;
use App\Services\BillService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BillController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate(['month' => ['nullable', 'date_format:Y-m'], 'per_page' => ['nullable', 'integer', 'min:1', 'max:100']]);
        $bills = Bill::where('user_id', $request->user()->id)->with('payments')
            ->orderByDesc('active')->orderBy('name')->orderBy('id')->paginate($request->integer('per_page', 20));

        return ApiResponse::success([
            'items' => BillResource::collection(collect($bills->items()))->resolve(),
            'meta' => ['current_page' => $bills->currentPage(), 'last_page' => $bills->lastPage(), 'per_page' => $bills->perPage(), 'total' => $bills->total()],
        ]);
    }

    public function store(StoreBillRequest $request): JsonResponse
    {
        $bill = Bill::create(['user_id' => $request->user()->id] + $request->validated());

        return ApiResponse::success(BillResource::make($bill->load('payments'))->resolve(), 'Tagihan tersimpan.', 201);
    }

    public function show(Request $request, int $bill): JsonResponse
    {
        $entry = Bill::where('user_id', $request->user()->id)->with('payments')->findOrFail($bill);

        return ApiResponse::success(BillResource::make($entry)->resolve());
    }

    public function update(StoreBillRequest $request, int $bill): JsonResponse
    {
        $entry = Bill::where('user_id', $request->user()->id)->findOrFail($bill);
        if ($entry->payments()->exists() && ($request->input('start_date') !== $entry->start_date->toDateString() || $request->input('frequency', $entry->frequency) !== $entry->frequency)) {
            return ApiResponse::error('Tagihan yang sudah dibayar tidak dapat diubah jadwalnya. Jeda tagihan ini dan buat jadwal baru.', 422);
        }
        $entry->update($request->validated());

        return ApiResponse::success(BillResource::make($entry->load('payments'))->resolve(), 'Tagihan diperbarui.');
    }

    public function pay(PayBillRequest $request, int $bill, BillService $service): JsonResponse
    {
        $entry = Bill::where('user_id', $request->user()->id)->findOrFail($bill);

        return ApiResponse::success(BillResource::make($service->pay($request->user(), $entry, $request->validated()))->resolve(), 'Pembayaran dicatat.');
    }
}
