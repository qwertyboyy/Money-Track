<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\User;
use App\Support\ApiResponse;
use App\Support\DefaultCategories;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = DB::transaction(function () use ($request): User {
            $user = User::create($request->safe()->only(['name', 'email', 'password']));
            $user->categories()->createMany(DefaultCategories::all());

            return $user;
        });

        return ApiResponse::success([
            'user' => $user,
            'token' => $user->createToken($request->string('device_name', 'mobile')->toString())->plainTextToken,
        ], 'Akun berhasil dibuat.', 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', $request->string('email')->lower()->toString())->first();

        if (! $user || ! Hash::check($request->string('password')->toString(), $user->password)) {
            return ApiResponse::error('Email atau password tidak sesuai.', 422, [
                'email' => ['Email atau password tidak sesuai.'],
            ]);
        }

        return ApiResponse::success([
            'user' => $user,
            'token' => $user->createToken($request->string('device_name', 'mobile')->toString())->plainTextToken,
        ], 'Berhasil masuk.');
    }

    public function user(Request $request): JsonResponse
    {
        return ApiResponse::success($request->user(), 'Data pengguna berhasil diambil.');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return ApiResponse::success(message: 'Berhasil keluar.');
    }
}
