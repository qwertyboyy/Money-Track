<?php

namespace Tests\Feature\Api;

use App\Models\AdReward;
use App\Models\AiUsage;
use App\Models\Subscription;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AiCreditApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_credit_status_requires_authentication(): void
    {
        $this->getJson('/api/ai/credits')->assertUnauthorized();
    }

    public function test_free_account_has_five_credits_and_cannot_override_its_plan(): void
    {
        $user = User::factory()->create();
        AiUsage::factory()->count(3)->create();

        $this->actingAs($user)->getJson('/api/ai/credits?plan=pro&remaining=999')
            ->assertOk()->assertJsonPath('data.remaining', 5)->assertJsonPath('data.plan', 'free');
    }

    public function test_sixth_chat_is_blocked_before_the_provider_is_called(): void
    {
        Http::preventStrayRequests();
        $user = User::factory()->create();
        AiUsage::factory()->count(5)->create(['user_id' => $user->id]);

        $this->actingAs($user)->postJson('/api/ai/chat', ['message' => 'Halo'])
            ->assertStatus(402);

        Http::assertNothingSent();
        $this->assertDatabaseCount('ai_usages', 5);
    }

    public function test_successful_chat_uses_one_credit_even_after_reopening_the_conversation(): void
    {
        config(['services.gemini.key' => 'test-key']);
        Http::preventStrayRequests();
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [[
            'finishReason' => 'STOP', 'content' => ['role' => 'model', 'parts' => [['text' => 'Halo!']]],
        ]]])]);
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/ai/chat', ['message' => 'Halo'])->assertOk();
        $this->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 4);
        $this->getJson('/api/ai/conversations')->assertOk();
        $this->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 4);

        $this->assertDatabaseHas('ai_usages', ['user_id' => $user->id, 'status' => 'succeeded', 'kind' => 'chat']);
        Http::assertSentCount(1);
    }

    public function test_failed_provider_request_refunds_the_reserved_credit(): void
    {
        config(['services.gemini.key' => 'test-key']);
        Http::preventStrayRequests();
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([], 500)]);
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/ai/chat', ['message' => 'Halo'])->assertStatus(502);
        $this->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 5);

        $this->assertDatabaseHas('ai_usages', ['user_id' => $user->id, 'status' => 'refunded']);
        $this->assertDatabaseCount('ai_messages', 0);
    }

    public function test_weekly_credits_reset_on_monday_in_the_application_timezone(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-11-29T23:59:00+07:00'));
        $user = User::factory()->create();
        AiUsage::factory()->count(5)->create(['user_id' => $user->id]);
        $this->actingAs($user)->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 0);

        $this->travelTo(CarbonImmutable::parse('2026-11-30T00:00:00+07:00'));
        $this->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 5)
            ->assertJsonPath('data.resets_at', '2026-12-07T00:00:00+07:00');
    }

    public function test_bonus_credits_require_a_verified_ad_and_expire_with_the_week(): void
    {
        $user = User::factory()->create();
        AiUsage::factory()->count(5)->create(['user_id' => $user->id]);
        AdReward::factory()->create(['user_id' => $user->id]);
        AdReward::factory()->create(['user_id' => $user->id, 'credited_at' => now(), 'period_start' => now()->subWeek()->toDateString()]);
        AdReward::factory()->create(['user_id' => $user->id, 'credited_at' => now(), 'credits' => 2]);

        $this->actingAs($user)->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 2);
    }

    public function test_active_pro_has_unlimited_ai_and_no_ads_but_expired_pro_returns_to_free(): void
    {
        $user = User::factory()->create();
        $subscription = Subscription::factory()->create(['user_id' => $user->id]);
        AiUsage::factory()->count(8)->create(['user_id' => $user->id, 'funding' => 'pro']);
        $this->actingAs($user)->getJson('/api/ai/credits')->assertJsonPath('data.unlimited', true)
            ->assertJsonPath('data.remaining', null)->assertJsonPath('data.ads_enabled', false);

        $subscription->update(['expires_at' => now()->subSecond()]);
        $this->getJson('/api/ai/credits')->assertJsonPath('data.unlimited', false)->assertJsonPath('data.remaining', 5);
    }
}
