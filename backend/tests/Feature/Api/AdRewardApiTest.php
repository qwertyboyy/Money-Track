<?php

namespace Tests\Feature\Api;

use App\Models\AdReward;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AdRewardApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_starting_an_ad_session_does_not_grant_credit(): void
    {
        config(['nara.ads.enabled' => true, 'nara.ads.rewarded_units' => ['unit-123']]);
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/ads/rewards', ['credits' => 999])->assertCreated()->assertJsonPath('data.credits', 1);
        $this->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 5);

        $this->assertDatabaseHas('ad_rewards', ['user_id' => $user->id, 'credits' => 1, 'credited_at' => null]);
    }

    public function test_signed_reward_grants_once_and_repeated_callback_is_idempotent(): void
    {
        config(['nara.ads.enabled' => true, 'nara.ads.rewarded_units' => ['unit-123']]);
        Http::preventStrayRequests();
        $user = User::factory()->create();
        $session = AdReward::factory()->create(['user_id' => $user->id]);
        $url = $this->signedCallback($session);

        $this->getJson($url)->assertOk();
        $this->getJson($url)->assertOk();
        $this->actingAs($user)->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 6);

        $this->assertDatabaseHas('ad_rewards', ['id' => $session->id, 'transaction_id' => 'google-transaction']);
        $this->assertNotNull($session->refresh()->credited_at);
        Http::assertNothingSent();
    }

    public function test_unsigned_or_tampered_callbacks_cannot_add_credit(): void
    {
        config(['nara.ads.enabled' => true, 'nara.ads.rewarded_units' => ['unit-123']]);
        $session = AdReward::factory()->create();
        $url = $this->signedCallback($session);

        $this->getJson('/api/ads/reward/callback?custom_data='.$session->id.'&credits=999')->assertForbidden();
        $this->getJson(str_replace('reward_amount=1', 'reward_amount=999', $url))->assertForbidden();
        $this->getJson($url.'&custom_data='.$session->id.'&user_id='.$session->user_id)->assertForbidden();

        $this->assertNull($session->refresh()->credited_at);
    }

    public function test_another_user_cannot_read_reward_status(): void
    {
        $session = AdReward::factory()->create();

        $this->actingAs(User::factory()->create())->getJson('/api/ads/rewards/'.$session->id)->assertNotFound();
    }

    public function test_disabled_ads_cannot_create_a_session_and_authentication_is_required(): void
    {
        $this->postJson('/api/ads/rewards')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->postJson('/api/ads/rewards')->assertStatus(503);
        $this->assertDatabaseCount('ad_rewards', 0);
    }

    public function test_an_ad_completed_after_weekly_reset_adds_credit_to_the_new_week(): void
    {
        config(['nara.ads.enabled' => true, 'nara.ads.rewarded_units' => ['unit-123']]);
        $this->travelTo(CarbonImmutable::parse('2026-11-29T23:59:00+07:00'));
        $user = User::factory()->create();
        $session = AdReward::factory()->create(['user_id' => $user->id]);
        $this->travelTo(CarbonImmutable::parse('2026-11-30T00:01:00+07:00'));

        $this->getJson($this->signedCallback($session))->assertOk();
        $this->actingAs($user)->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 6);

        $this->assertSame('2026-11-30', $session->refresh()->period_start);
    }

    private function signedCallback(AdReward $session): string
    {
        $key = openssl_pkey_get_private(file_get_contents(base_path('tests/Fixtures/admob-test-key.pem')));
        Cache::put('admob-verifier-keys', [['keyId' => 1, 'pem' => openssl_pkey_get_details($key)['key']]], 3600);
        $query = http_build_query(['ad_network' => 'google', 'ad_unit' => 'unit-123', 'custom_data' => $session->id,
            'reward_amount' => 1, 'reward_item' => 'credit', 'timestamp' => now()->timestamp * 1000,
            'transaction_id' => 'google-transaction', 'user_id' => $session->user_id], '', '&', PHP_QUERY_RFC3986);
        openssl_sign($query, $signature, $key, OPENSSL_ALGO_SHA256);
        $encoded = rtrim(strtr(base64_encode($signature), '+/', '-_'), '=');

        return '/api/ads/reward/callback?'.$query.'&signature='.$encoded.'&key_id=1';
    }
}
