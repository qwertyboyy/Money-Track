<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AdReward;
use App\Services\AdRewardService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdRewardController extends Controller
{
    public function store(Request $request, AdRewardService $rewards): JsonResponse
    {
        $session = $rewards->start($request->user());

        return ApiResponse::success(['id' => $session->id, 'user_id' => (string) $session->user_id,
            'credits' => $session->credits, 'expires_at' => $session->expires_at->toIso8601String()], status: 201);
    }

    public function show(Request $request, string $reward): JsonResponse
    {
        $session = AdReward::where('user_id', $request->user()->id)->findOrFail($reward);

        return ApiResponse::success(['id' => $session->id, 'credited' => $session->credited_at !== null]);
    }

    public function callback(Request $request, AdRewardService $rewards): JsonResponse
    {
        $rewards->verify($request);

        return ApiResponse::success();
    }
}
