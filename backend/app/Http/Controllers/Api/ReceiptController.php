<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\ConfirmReceiptRequest;
use App\Http\Requests\Finance\ScanReceiptRequest;
use App\Http\Resources\TransactionResource;
use App\Models\Receipt;
use App\Services\AiCreditService;
use App\Services\ReceiptService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReceiptController extends Controller
{
    public function store(ScanReceiptRequest $request, ReceiptService $receipts, AiCreditService $credits): JsonResponse
    {
        $receipt = $credits->run($request->user(), 'receipt', fn (): Receipt => $receipts->scan($request->user(), $request->file('photo')));

        return ApiResponse::success(['id' => $receipt->id, 'extracted' => $receipt->extracted, 'transaction_id' => null], status: 201);
    }

    public function show(Request $request, int $receipt): JsonResponse
    {
        $record = Receipt::where('user_id', $request->user()->id)->findOrFail($receipt);

        return ApiResponse::success($record->only(['id', 'extracted', 'transaction_id']));
    }

    public function photo(Request $request, int $receipt): BinaryFileResponse
    {
        $record = Receipt::where('user_id', $request->user()->id)->findOrFail($receipt);
        $disk = Storage::disk('local');
        abort_unless($disk->exists($record->photo_path), 404);

        return response()->file($disk->path($record->photo_path), ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff'])->setPrivate();
    }

    public function confirm(ConfirmReceiptRequest $request, int $receipt, ReceiptService $receipts): JsonResponse
    {
        $transaction = $receipts->confirm($request->user(), $receipt, $request->validated());

        return ApiResponse::success(TransactionResource::make($transaction)->resolve(), 'Struk disimpan sebagai satu transaksi beserta rincian barang.');
    }
}
