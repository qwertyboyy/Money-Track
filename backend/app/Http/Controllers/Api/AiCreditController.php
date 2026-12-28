<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AiCreditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AiCreditController extends Controller
{
    public function __invoke(Request $request, AiCreditService $credits): JsonResponse
    {
        return ApiResponse::success($credits->status($request->user()));
    }
}
