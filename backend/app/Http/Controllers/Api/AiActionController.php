<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Ai\ConfirmActionRequest;
use App\Http\Resources\AiMessageResource;
use App\Services\AiActionService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class AiActionController extends Controller
{
    public function __invoke(ConfirmActionRequest $request, int $message, AiActionService $actions): JsonResponse
    {
        $result = $actions->confirm($request->user(), $message, $request->boolean('confirmed'));

        return ApiResponse::success(AiMessageResource::make($result)->resolve(), 'Keputusan atas usulan AI berhasil diproses.');
    }
}
