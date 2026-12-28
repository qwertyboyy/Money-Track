<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\AiServiceException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Ai\ChatRequest;
use App\Http\Resources\AiMessageResource;
use App\Services\AiChatService;
use App\Services\AiCreditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class AiChatController extends Controller
{
    public function __invoke(ChatRequest $request, AiChatService $chat, AiCreditService $credits): JsonResponse
    {
        try {
            $message = $credits->run($request->user(), 'chat', fn () => $chat->chat($request->user(), $request->validated('message'),
                $request->filled('conversation_id') ? $request->integer('conversation_id') : null));
        } catch (AiServiceException $exception) {
            return ApiResponse::error($exception->getMessage(), $exception->status);
        }

        return ApiResponse::success([
            'conversation_id' => $message->conversation_id,
            'message' => AiMessageResource::make($message)->resolve(),
        ], 'Pesan AI berhasil diproses.');
    }
}
