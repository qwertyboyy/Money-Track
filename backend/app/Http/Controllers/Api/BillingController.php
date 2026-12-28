<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AiCreditService;
use App\Services\SubscriptionService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BillingController extends Controller
{
    public function show(Request $request, SubscriptionService $subscriptions, AiCreditService $credits): JsonResponse
    {
        $subscriptions->refresh($request->user());

        return ApiResponse::success(['credits' => $credits->status($request->user()), 'billing' => $subscriptions->status($request->user())]);
    }

    public function store(Request $request, SubscriptionService $subscriptions, AiCreditService $credits): JsonResponse
    {
        $data = $request->validate(['purchase_token' => ['required', 'string', 'max:4096']]);
        $subscriptions->verify($request->user(), $data['purchase_token']);

        return ApiResponse::success(['credits' => $credits->status($request->user()), 'billing' => $subscriptions->status($request->user())], 'Pembelian diverifikasi.');
    }
}
