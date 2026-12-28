<?php

namespace App\Services;

use App\Exceptions\AiServiceException;
use App\Models\AdReward;
use App\Models\AiUsage;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Throwable;

class AiCreditService
{
    public function __construct(private SubscriptionService $subscriptions) {}

    public function periodStart(): string
    {
        return CarbonImmutable::now(config('nara.timezone'))->startOfWeek(CarbonInterface::MONDAY)->toDateString();
    }

    /** @return array<string, mixed> */
    public function status(User $user, bool $refresh = true): array
    {
        if ($refresh) {
            $this->subscriptions->refresh($user);
        }
        $pro = $this->subscriptions->isPro($user);
        $purchaseRequired = (bool) config('nara.ai_purchase_required');
        $period = $this->periodStart();
        $used = AiUsage::where('user_id', $user->id)->where('period_start', $period)
            ->where('funding', 'free')->where(fn ($query) => $query->where('status', 'succeeded')
            ->orWhere(fn ($pending) => $pending->where('status', 'pending')->where('created_at', '>=', now()->subMinutes(15))))->count();
        $bonus = $purchaseRequired ? 0 : (int) AdReward::where('user_id', $user->id)->where('period_start', $period)->whereNotNull('credited_at')->sum('credits');
        $limit = $purchaseRequired ? 0 : config('nara.weekly_free_credits');

        return [
            'plan' => $pro ? 'pro' : 'free', 'unlimited' => $pro,
            'purchase_required' => $purchaseRequired, 'access_required' => $purchaseRequired && ! $pro,
            'weekly_limit' => $limit, 'used' => $used, 'bonus' => $bonus,
            'remaining' => $pro ? null : max(0, $limit + $bonus - $used),
            'resets_at' => CarbonImmutable::parse($period, config('nara.timezone'))->addWeek()->toIso8601String(),
            'timezone' => config('nara.timezone'),
            'ads_enabled' => ! $purchaseRequired && ! $pro && config('nara.ads.enabled') && count(config('nara.ads.rewarded_units')) > 0,
            'reward_credits' => config('nara.ads.reward_credits'),
        ];
    }

    public function run(User $user, string $kind, callable $operation): mixed
    {
        if (! config('nara.monetization_enabled')) {
            return $operation();
        }

        $this->subscriptions->refresh($user);
        $pro = $this->subscriptions->isPro($user);
        $usage = DB::transaction(function () use ($user, $kind, $pro): AiUsage {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            AiUsage::where('user_id', $user->id)->where('status', 'pending')->where('created_at', '<', now()->subMinutes(15))
                ->update(['status' => 'refunded']);
            $status = $this->status($user, false);
            if ($status['access_required']) {
                throw new AiServiceException('Fitur AI memerlukan akses berbayar. Lihat paket di pengaturan.', 402);
            }
            if (! $pro && $status['remaining'] < 1) {
                throw new AiServiceException('Kredit AI habis. Lihat paket dan saldo kredit di pengaturan.', 402);
            }

            return AiUsage::create(['user_id' => $user->id, 'period_start' => $this->periodStart(),
                'kind' => $kind, 'funding' => $pro ? 'pro' : 'free', 'status' => 'pending']);
        });
        try {
            $result = $operation();
            $usage->update(['status' => 'succeeded']);

            return $result;
        } catch (Throwable $exception) {
            $usage->update(['status' => 'refunded']);
            throw $exception;
        }
    }
}
