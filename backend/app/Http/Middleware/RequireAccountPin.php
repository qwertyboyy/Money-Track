<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireAccountPin
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user !== null && $user->pin_hash !== null && (int) $user->currentAccessToken()?->pin_verified_version !== $user->pin_version) {
            return ApiResponse::error('Masukkan PIN akun untuk melanjutkan.', 423, ['code' => ['pin_required']]);
        }

        return $next($request);
    }
}
