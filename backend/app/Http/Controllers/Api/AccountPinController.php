<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

class AccountPinController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return $this->status($request->user(), $request);
    }

    public function store(Request $request): JsonResponse
    {
        $input = $request->validate([
            'pin' => ['required', 'string', 'regex:/\A[0-9]{6}\z/'],
            'current_pin' => ['nullable', 'string', 'regex:/\A[0-9]{6}\z/'],
        ]);

        return DB::transaction(function () use ($request, $input): JsonResponse {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            if ($user->pin_hash !== null) {
                if (empty($input['current_pin'])) {
                    return ApiResponse::error('PIN akun sudah ada. Masukkan PIN lama untuk menggantinya.', 409);
                }
                if ($response = $this->check($user, $request, $input['current_pin'])) {
                    return $response;
                }
            }

            return $this->savePin($user, $request, $input['pin']);
        });
    }

    public function verify(Request $request): JsonResponse
    {
        $input = $request->validate(['pin' => ['required', 'string', 'regex:/\A[0-9]{6}\z/']]);

        return DB::transaction(function () use ($request, $input): JsonResponse {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            if ($user->pin_hash === null) {
                return ApiResponse::error('Buat PIN akun terlebih dahulu.', 409);
            }
            if ($response = $this->check($user, $request, $input['pin'])) {
                return $response;
            }
            $request->user()->currentAccessToken()->forceFill(['pin_verified_version' => $user->pin_version])->save();

            return $this->status($user, $request, true);
        });
    }

    public function reset(Request $request): JsonResponse
    {
        $input = $request->validate(['pin' => ['required', 'string', 'regex:/\A[0-9]{6}\z/']]);

        return DB::transaction(function () use ($request, $input): JsonResponse {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            $token = $request->user()->currentAccessToken();
            if (! $this->canReset($token)) {
                return ApiResponse::error('Untuk mengganti PIN yang lupa, keluar lalu login kembali terlebih dahulu.', 403);
            }
            $token->forceFill(['pin_reset_used_at' => now()])->save();
            $user->tokens()->where('id', '!=', $token->id)->delete();

            return $this->savePin($user, $request, $input['pin']);
        });
    }

    private function canReset(?object $token): bool
    {
        return $token instanceof PersonalAccessToken && $token->pin_reset_used_at === null
            && $token->created_at !== null && $token->created_at->greaterThanOrEqualTo(now()->subMinutes(5));
    }

    private function savePin(User $user, Request $request, string $pin): JsonResponse
    {
        $user->forceFill([
            'pin_hash' => Hash::driver('argon2id')->make($pin),
            'pin_version' => $user->pin_version + 1,
            'pin_attempts' => 0,
            'pin_blocked_until' => null,
        ])->save();
        $request->user()->currentAccessToken()->forceFill(['pin_verified_version' => $user->pin_version])->save();

        return $this->status($user, $request, true);
    }

    private function check(User $user, Request $request, string $pin): ?JsonResponse
    {
        if ($user->pin_blocked_until?->isFuture()) {
            return $this->status($user, $request, false, 429);
        }
        if (! Hash::driver('argon2id')->check($pin, $user->pin_hash)) {
            $attempts = min(100000, $user->pin_attempts + 1);
            $pause = $attempts % 5 === 0 ? min(900, 60 * 2 ** min(4, intdiv($attempts, 5) - 1)) : 0;
            $user->forceFill([
                'pin_attempts' => $attempts,
                'pin_blocked_until' => $pause ? now()->addSeconds($pause) : null,
            ])->save();

            return $this->status($user, $request, false, $pause ? 429 : 422);
        }
        $user->forceFill(['pin_attempts' => 0, 'pin_blocked_until' => null])->save();

        return null;
    }

    private function status(User $user, Request $request, ?bool $accepted = null, int $code = 200): JsonResponse
    {
        $token = $request->user()->currentAccessToken();
        $retryAfter = $user->pin_blocked_until?->isFuture()
            ? (int) ceil(now()->diffInSeconds($user->pin_blocked_until)) : 0;
        $response = response()->json([
            'success' => $code === 200,
            'message' => $code === 429 ? 'Terlalu banyak PIN salah. Tunggu sebentar sebelum mencoba lagi.'
                : ($accepted === false ? 'PIN salah. Silakan coba lagi.' : 'Keamanan PIN akun berhasil diperiksa.'),
            'data' => [
                'configured' => $user->pin_hash !== null,
                'version' => $user->pin_version,
                'verified' => $user->pin_hash !== null && (int) $token?->pin_verified_version === $user->pin_version,
                'retry_after' => $retryAfter,
                'reset_available' => $this->canReset($token),
                'accepted' => $accepted,
            ],
        ], $code)->header('Cache-Control', 'no-store');
        if ($retryAfter > 0) {
            $response->header('Retry-After', (string) $retryAfter);
        }

        return $response;
    }
}
