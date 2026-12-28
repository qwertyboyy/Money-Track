<?php

namespace App\Services;

use App\Exceptions\AiServiceException;
use App\Models\Subscription;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class SubscriptionService
{
    public function __construct(private GooglePlayService $google) {}

    public function accountId(User $user): string
    {
        return hash_hmac('sha256', 'nara-user:'.$user->id, config('app.key'));
    }

    public function isPro(User $user): bool
    {
        $subscription = Subscription::where('user_id', $user->id)->first();

        return $subscription !== null && $subscription->active()
            && $subscription->verified_at->greaterThan(now()->subMinutes(30));
    }

    public function refresh(User $user): void
    {
        $subscription = Subscription::where('user_id', $user->id)->first();
        if ($subscription && $subscription->verified_at->lessThanOrEqualTo(now()->subMinutes(15))) {
            try {
                $this->verify($user, $subscription->purchase_token);
            } catch (AiServiceException $exception) {
                if ($exception->status !== 422) {
                    throw $exception;
                }
                $subscription->update(['state' => 'SUBSCRIPTION_STATE_EXPIRED', 'verified_at' => now()]);
            }
        }
    }

    /** @return array<string, mixed> */
    public function status(User $user): array
    {
        return ['available' => $this->google->configured(), 'platform' => 'android',
            'products' => config('nara.google_play.products'), 'account_id' => $this->accountId($user),
            'package' => config('nara.google_play.package'),
            'subscription' => Subscription::where('user_id', $user->id)->first()?->only(['product_id', 'state', 'expires_at'])];
    }

    public function verify(User $user, string $token): Subscription
    {
        $hash = hash('sha256', $token);
        $purchase = $this->google->purchase($token);
        if (! hash_equals($this->accountId($user), (string) data_get($purchase, 'externalAccountIdentifiers.obfuscatedExternalAccountId', ''))) {
            throw new AiServiceException('Pembelian ini tidak terhubung ke akun NARA Anda.', 422);
        }
        $line = collect($purchase['lineItems'])->first(fn ($item): bool => is_array($item)
            && in_array($item['productId'] ?? '', config('nara.google_play.products'), true));
        if (! $line || ! is_string($line['expiryTime'] ?? null) || ! is_string($purchase['subscriptionState'] ?? null)) {
            throw new AiServiceException('Produk langganan NARA tidak ditemukan pada pembelian ini.', 422);
        }
        try {
            $expires = CarbonImmutable::parse($line['expiryTime']);
        } catch (\Throwable) {
            throw new AiServiceException('Masa berlaku pembelian belum dapat diverifikasi.', 422);
        }

        return DB::transaction(function () use ($user, $hash, $token, $line, $purchase, $expires): Subscription {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            if (Subscription::where('token_hash', $hash)->where('user_id', '!=', $user->id)->exists()) {
                throw new AiServiceException('Pembelian sudah terhubung ke akun lain.', 422);
            }

            return Subscription::updateOrCreate(['user_id' => $user->id], [
                'provider' => 'google_play', 'product_id' => $line['productId'], 'purchase_token' => $token,
                'token_hash' => $hash, 'state' => $purchase['subscriptionState'], 'expires_at' => $expires, 'verified_at' => now(),
            ]);
        });
    }

    public function sync(): void
    {
        Subscription::query()->orderBy('id')->chunkById(100, function ($subscriptions): void {
            foreach ($subscriptions as $subscription) {
                try {
                    $this->verify(User::findOrFail($subscription->user_id), $subscription->purchase_token);
                } catch (AiServiceException $exception) {
                    if ($exception->status === 422) {
                        $subscription->update(['state' => 'SUBSCRIPTION_STATE_EXPIRED', 'verified_at' => now()]);
                    }
                    report($exception);
                }
            }
        });
    }
}
