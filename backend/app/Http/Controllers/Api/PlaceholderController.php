<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class PlaceholderController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return ApiResponse::error('Endpoint ini akan tersedia pada phase implementasi berikutnya.', 501);
    }
}
