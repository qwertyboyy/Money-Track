<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\FinancialSummaryRequest;
use App\Services\FinancialService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class FinancialSummaryController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(FinancialSummaryRequest $request, FinancialService $financialService): JsonResponse
    {
        return ApiResponse::success(
            $financialService->summary(
                $request->user(),
                $request->validated('date_from'),
                $request->validated('date_to'),
            ),
            'Ringkasan keuangan berhasil diambil.',
        );
    }
}
