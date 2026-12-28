<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AiConversationResource;
use App\Http\Resources\AiMessageResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AiConversationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);
        $page = $request->user()->aiConversations()->orderByDesc('updated_at')->orderByDesc('id')->paginate(20);

        return ApiResponse::success([
            'items' => AiConversationResource::collection(collect($page->items()))->resolve(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function show(Request $request, int $conversation): JsonResponse
    {
        $request->validate(['before_id' => ['sometimes', 'integer', 'min:1']]);
        $record = $request->user()->aiConversations()->findOrFail($conversation);
        $messages = $record->messages()
            ->when($request->filled('before_id'), fn ($query) => $query->where('id', '<', $request->integer('before_id')))
            ->orderByDesc('id')->limit(51)->get();
        $hasMore = $messages->count() > 50;
        $items = $messages->take(50)->reverse()->values();

        return ApiResponse::success([
            'conversation' => AiConversationResource::make($record)->resolve(),
            'messages' => AiMessageResource::collection($items)->resolve(),
            'meta' => ['has_more' => $hasMore, 'next_before_id' => $hasMore ? $items->first()->id : null],
        ]);
    }

    public function destroy(Request $request, int $conversation): JsonResponse
    {
        $request->user()->aiConversations()->findOrFail($conversation)->delete();

        return ApiResponse::success(message: 'Percakapan berhasil dihapus.');
    }
}
