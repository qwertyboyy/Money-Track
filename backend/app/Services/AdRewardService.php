<?php

namespace App\Services;

use App\Exceptions\AiServiceException;
use App\Models\AdReward;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class AdRewardService
{
    public function __construct(private AiCreditService $credits) {}

    public function start(User $user): AdReward
    {
        if (! $this->credits->status($user)['ads_enabled']) {
            throw new AiServiceException('Iklan penambah kredit belum tersedia untuk akun ini.', 503);
        }

        return AdReward::create(['user_id' => $user->id, 'period_start' => $this->credits->periodStart(),
            'credits' => config('nara.ads.reward_credits'), 'expires_at' => now()->addHour()]);
    }

    public function verify(Request $request): void
    {
        $query = (string) $request->server('QUERY_STRING');
        $offset = strpos($query, '&signature=');
        abort_if($offset === false || substr_count($query, 'signature=') !== 1 || substr_count($query, 'key_id=') !== 1, 403);
        abort_unless(preg_match('/\Asignature=[A-Za-z0-9_%=-]+&key_id=[0-9]+\z/', substr($query, $offset + 1)) === 1, 403);
        $signature = $request->query('signature');
        $keyId = $request->query('key_id');
        abort_unless(is_string($signature) && is_string($keyId), 403);
        $raw = strtr($signature, '-_', '+/');
        $decoded = base64_decode($raw.str_repeat('=', (4 - strlen($raw) % 4) % 4), true);
        abort_if($decoded === false, 403);
        $keys = Cache::remember('admob-verifier-keys', 21600, function (): array {
            $response = Http::connectTimeout(5)->timeout(10)->get('https://www.gstatic.com/admob/reward/verifier-keys.json');
            if (! $response->successful() || ! is_array($response->json('keys'))) {
                throw new AiServiceException('Verifikasi hadiah iklan belum tersedia.', 503);
            }

            return $response->json('keys');
        });
        $key = collect($keys)->first(fn ($item): bool => is_array($item) && (string) ($item['keyId'] ?? '') === $keyId);
        abort_unless(is_string($key['pem'] ?? null) && openssl_verify(substr($query, 0, $offset), $decoded, $key['pem'], OPENSSL_ALGO_SHA256) === 1, 403);
        abort_unless(config('nara.ads.enabled') && in_array($request->query('ad_unit'), config('nara.ads.rewarded_units'), true), 403);
        $data = $request->validate(['custom_data' => ['required', 'uuid'], 'user_id' => ['required', 'integer'],
            'transaction_id' => ['required', 'string', 'max:255'], 'timestamp' => ['required', 'integer', 'min:1']]);
        DB::transaction(function () use ($data): void {
            $session = AdReward::whereKey($data['custom_data'])->lockForUpdate()->firstOrFail();
            abort_unless((string) $session->user_id === (string) $data['user_id'], 403);
            if ($session->credited_at !== null) {
                abort_unless($session->transaction_id === $data['transaction_id'], 403);

                return;
            }
            $timestamp = (int) floor($data['timestamp'] / 1000);
            abort_unless($timestamp >= $session->created_at->timestamp - 60 && $timestamp <= $session->expires_at->timestamp, 403);
            abort_if(AdReward::where('transaction_id', $data['transaction_id'])->exists(), 403);
            $session->update(['transaction_id' => $data['transaction_id'], 'credited_at' => now(),
                'period_start' => CarbonImmutable::createFromTimestampUTC($timestamp)->setTimezone(config('nara.timezone'))
                    ->startOfWeek(CarbonInterface::MONDAY)->toDateString()]);
        });
    }
}
