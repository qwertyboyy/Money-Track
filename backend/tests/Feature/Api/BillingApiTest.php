<?php

namespace Tests\Feature\Api;

use App\Models\Subscription;
use App\Models\User;
use App\Services\SubscriptionService;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BillingApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_billing_requires_authentication_and_is_unavailable_until_configured(): void
    {
        $this->getJson('/api/billing')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/api/billing')->assertOk()->assertJsonPath('data.billing.available', false);
        $this->postJson('/api/billing/google/verify', ['purchase_token' => 'fake'])->assertStatus(503);
        $this->assertDatabaseCount('subscriptions', 0);
    }

    public function test_verified_google_purchase_activates_unlimited_pro_and_encrypts_the_token(): void
    {
        $user = User::factory()->create();
        $this->configureGoogle($user);

        $this->actingAs($user)->postJson('/api/billing/google/verify', ['purchase_token' => 'valid-token', 'plan' => 'pro'])
            ->assertOk()->assertJsonPath('data.credits.plan', 'pro')->assertJsonPath('data.credits.remaining', null);

        $subscription = Subscription::where('user_id', $user->id)->firstOrFail();
        $this->assertSame('valid-token', $subscription->purchase_token);
        $this->assertNotSame('valid-token', $subscription->getRawOriginal('purchase_token'));
        $this->assertDatabaseCount('subscriptions', 1);
        Http::assertSent(fn ($request): bool => $request->hasHeader('Authorization', 'Bearer test-oauth'));
    }

    public function test_invalid_purchase_never_activates_pro(): void
    {
        $user = User::factory()->create();
        $this->configureGoogle($user, status: 404);

        $this->actingAs($user)->postJson('/api/billing/google/verify', ['purchase_token' => 'forged'])->assertUnprocessable();

        $this->assertDatabaseCount('subscriptions', 0);
        $this->getJson('/api/ai/credits')->assertJsonPath('data.plan', 'free');
    }

    public function test_purchase_bound_to_another_account_cannot_be_claimed(): void
    {
        $owner = User::factory()->create();
        $this->configureGoogle($owner);

        $this->actingAs(User::factory()->create())->postJson('/api/billing/google/verify', ['purchase_token' => 'stolen-token'])->assertUnprocessable();

        $this->assertDatabaseCount('subscriptions', 0);
    }

    public function test_revoked_purchase_has_no_pro_access_even_with_a_future_expiry(): void
    {
        $user = User::factory()->create();
        $this->configureGoogle($user, 'SUBSCRIPTION_STATE_EXPIRED');

        $this->actingAs($user)->postJson('/api/billing/google/verify', ['purchase_token' => 'revoked-token'])
            ->assertOk()->assertJsonPath('data.credits.plan', 'free');
    }

    public function test_cancelled_subscription_keeps_access_until_the_paid_period_ends(): void
    {
        $user = User::factory()->create();
        $this->configureGoogle($user, 'SUBSCRIPTION_STATE_CANCELED');

        $this->actingAs($user)->postJson('/api/billing/google/verify', ['purchase_token' => 'cancelled-token'])
            ->assertOk()->assertJsonPath('data.credits.plan', 'pro');
    }

    private function configureGoogle(User $user, string $state = 'SUBSCRIPTION_STATE_ACTIVE', int $status = 200): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('google-test.json', '{}');
        $file = Storage::disk('local')->path('google-test.json');
        config(['nara.google_play.service_account_file' => $file, 'nara.google_play.products' => ['nara_pro_monthly']]);
        Cache::put('google-play-oauth:'.hash('sha256', $file), 'test-oauth', 3600);
        Http::preventStrayRequests();
        Http::fake(['androidpublisher.googleapis.com/*' => Http::response([
            'subscriptionState' => $state,
            'externalAccountIdentifiers' => ['obfuscatedExternalAccountId' => app(SubscriptionService::class)->accountId($user)],
            'lineItems' => [['productId' => 'nara_pro_monthly', 'expiryTime' => now()->addMonth()->toIso8601String()]],
        ], $status)]);
    }
}
