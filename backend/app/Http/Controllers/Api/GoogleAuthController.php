<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ApiResponse;
use App\Support\DefaultCategories;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class GoogleAuthController extends Controller
{
    public function start(Request $request): JsonResponse
    {
        $input = $request->validate(['platform' => ['required', 'in:mobile,web']]);
        $redirect = config('services.google.'.($input['platform'] === 'web' ? 'web_redirect' : 'app_redirect'));

        if (! config('services.google.client_id') || ! config('services.google.client_secret')
            || ! config('services.google.redirect_uri') || ! $redirect) {
            return ApiResponse::error('Login Google belum dikonfigurasi. Gunakan email dan password sementara.', 503);
        }

        $state = Str::random(64);
        $secret = Str::random(64);
        $verifier = Str::random(64);
        Cache::put('google-state:'.hash('sha256', $state), [
            'exchange_key' => 'google-exchange:'.hash('sha256', $secret),
            'redirect' => $redirect,
            'verifier' => $verifier,
        ], now()->addMinutes(5));

        return ApiResponse::success([
            'secret' => $secret,
            'redirect_uri' => $redirect,
            'authorization_url' => 'https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query([
                'client_id' => config('services.google.client_id'),
                'redirect_uri' => config('services.google.redirect_uri'),
                'response_type' => 'code',
                'scope' => 'openid email profile',
                'state' => $state,
                'prompt' => 'select_account',
                'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
                'code_challenge_method' => 'S256',
            ], '', '&', PHP_QUERY_RFC3986),
        ])->header('Cache-Control', 'no-store');
    }

    public function callback(Request $request): JsonResponse|RedirectResponse
    {
        $input = $request->validate([
            'state' => ['required', 'string', 'size:64'],
            'code' => ['nullable', 'string', 'max:4096'],
            'error' => ['nullable', 'string', 'max:255'],
        ]);
        $key = 'google-state:'.hash('sha256', $input['state']);
        $lock = Cache::lock($key.':lock', 60);
        if (! $lock->get()) {
            return ApiResponse::error('Login sedang diproses.', 409);
        }

        try {
            $flow = Cache::pull($key);
            if (! $flow) {
                return ApiResponse::error('Sesi Google kedaluwarsa atau sudah digunakan. Mulai login lagi.', 422);
            }

            $result = ['error' => 'Login Google dibatalkan atau gagal. Silakan coba lagi.'];
            if (empty($input['error']) && ! empty($input['code'])) {
                $result = $this->googleProfile($input['code'], $flow['verifier']);
            }

            Cache::put($flow['exchange_key'], $result, now()->addMinute());

            return redirect()->away($flow['redirect'])
                ->header('Cache-Control', 'no-store')
                ->header('Referrer-Policy', 'no-referrer');
        } finally {
            $lock->release();
        }
    }

    public function exchange(Request $request): JsonResponse
    {
        $input = $request->validate(['secret' => ['required', 'string', 'size:64']]);
        $key = 'google-exchange:'.hash('sha256', $input['secret']);
        $lock = Cache::lock($key.':lock', 30);
        if (! $lock->get()) {
            return ApiResponse::error('Login sedang diproses.', 409);
        }

        try {
            $result = Cache::pull($key);
            if (! $result) {
                return ApiResponse::error('Sesi Google kedaluwarsa atau belum selesai. Mulai login lagi.', 422);
            }
            if (isset($result['error'])) {
                return ApiResponse::error($result['error'], 422);
            }

            return DB::transaction(function () use ($result): JsonResponse {
                $user = User::where('google_id', $result['sub'])->first();
                if (! $user) {
                    if (User::where('email', $result['email'])->exists()) {
                        return ApiResponse::error('Email ini sudah terdaftar. Silakan masuk menggunakan password akun lama.', 409);
                    }
                    $user = new User([
                        'name' => $result['name'],
                        'email' => $result['email'],
                        'password' => Str::random(64),
                    ]);
                    $user->google_id = $result['sub'];
                    $user->email_verified_at = now();
                    $user->save();
                    $user->categories()->createMany(DefaultCategories::all());
                }

                return ApiResponse::success([
                    'user' => $user,
                    'token' => $user->createToken('Google login')->plainTextToken,
                ], 'Berhasil masuk dengan Google.')->header('Cache-Control', 'no-store');
            });
        } catch (UniqueConstraintViolationException) {
            return ApiResponse::error('Akun sudah terdaftar. Silakan ulangi login.', 409);
        } finally {
            $lock->release();
        }
    }

    /** @return array{sub: string, email: string, name: string}|array{error: string} */
    private function googleProfile(string $code, string $verifier): array
    {
        $error = ['error' => 'Google belum dapat memverifikasi akun. Silakan coba lagi.'];
        try {
            $token = Http::asForm()->acceptJson()->connectTimeout(5)->timeout(15)
                ->post('https://oauth2.googleapis.com/token', [
                    'client_id' => config('services.google.client_id'),
                    'client_secret' => config('services.google.client_secret'),
                    'redirect_uri' => config('services.google.redirect_uri'),
                    'grant_type' => 'authorization_code',
                    'code' => $code,
                    'code_verifier' => $verifier,
                ]);
            if (! $token->successful() || ! is_string($token->json('access_token')) || $token->json('access_token') === '') {
                return $error;
            }

            $profile = Http::withToken($token->json('access_token'))->acceptJson()->connectTimeout(5)->timeout(15)
                ->get('https://openidconnect.googleapis.com/v1/userinfo');
            $data = $profile->json();
            if (! $profile->successful() || ! is_array($data) || ($data['email_verified'] ?? false) !== true
                || Validator::make($data, [
                    'sub' => ['required', 'string', 'max:255'],
                    'email' => ['required', 'email', 'max:255'],
                    'name' => ['sometimes', 'nullable', 'string', 'max:255'],
                ])->fails()) {
                return $error;
            }

            return [
                'sub' => $data['sub'],
                'email' => Str::lower($data['email']),
                'name' => $data['name'] ?? Str::before($data['email'], '@'),
            ];
        } catch (ConnectionException) {
            return $error;
        }
    }
}
