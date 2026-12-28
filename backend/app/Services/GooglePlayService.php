<?php

namespace App\Services;

use App\Exceptions\AiServiceException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class GooglePlayService
{
    public function configured(): bool
    {
        $file = config('nara.google_play.service_account_file');

        return is_string($file) && is_file($file) && count(config('nara.google_play.products')) > 0;
    }

    /** @return array<string, mixed> */
    public function purchase(string $token): array
    {
        if (! $this->configured()) {
            throw new AiServiceException('Langganan belum tersedia. Silakan coba lagi nanti.', 503);
        }
        try {
            $response = Http::withToken($this->accessToken())->acceptJson()->connectTimeout(10)->timeout(20)
                ->get('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'
                    .rawurlencode(config('nara.google_play.package')).'/purchases/subscriptionsv2/tokens/'.rawurlencode($token));
        } catch (ConnectionException) {
            throw new AiServiceException('Pembelian belum dapat diverifikasi. Coba pulihkan pembelian sebentar lagi.', 503);
        }
        if (in_array($response->status(), [400, 404, 410], true)) {
            throw new AiServiceException('Bukti pembelian tidak valid atau sudah tidak tersedia.', 422);
        }
        if (! $response->successful() || ! is_array($response->json('lineItems'))) {
            throw new AiServiceException('Google Play belum dapat memverifikasi langganan. Coba lagi.', 503);
        }

        return $response->json();
    }

    private function accessToken(): string
    {
        return Cache::remember('google-play-oauth:'.hash('sha256', config('nara.google_play.service_account_file')), 3000, function (): string {
            $credentials = json_decode(file_get_contents(config('nara.google_play.service_account_file')), true);
            if (! is_array($credentials) || ! is_string($credentials['client_email'] ?? null) || ! is_string($credentials['private_key'] ?? null)) {
                throw new AiServiceException('Konfigurasi verifikasi langganan belum lengkap.', 503);
            }
            $encode = fn (array $data): string => $this->base64Url(json_encode($data, JSON_THROW_ON_ERROR));
            $assertion = $encode(['alg' => 'RS256', 'typ' => 'JWT']).'.'.$encode([
                'iss' => $credentials['client_email'], 'scope' => 'https://www.googleapis.com/auth/androidpublisher',
                'aud' => 'https://oauth2.googleapis.com/token', 'iat' => now()->timestamp, 'exp' => now()->timestamp + 3600,
            ]);
            if (! openssl_sign($assertion, $signature, $credentials['private_key'], OPENSSL_ALGO_SHA256)) {
                throw new AiServiceException('Konfigurasi verifikasi langganan belum dapat digunakan.', 503);
            }
            try {
                $response = Http::asForm()->connectTimeout(10)->timeout(20)->post('https://oauth2.googleapis.com/token', [
                    'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                    'assertion' => $assertion.'.'.$this->base64Url($signature),
                ]);
            } catch (ConnectionException) {
                throw new AiServiceException('Verifikasi pembayaran belum dapat terhubung. Coba lagi.', 503);
            }
            $token = $response->json('access_token');
            if (! $response->successful() || ! is_string($token) || $token === '') {
                throw new AiServiceException('Verifikasi pembayaran belum tersedia. Coba lagi nanti.', 503);
            }

            return $token;
        });
    }

    private function base64Url(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}
