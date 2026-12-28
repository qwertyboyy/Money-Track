<?php

namespace Tests\Feature\Api;

use App\Models\AdReward;
use App\Models\Receipt;
use App\Models\Subscription;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PaidAiAccessApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['nara.ai_purchase_required' => true]);
    }

    public function test_unpaid_account_has_no_free_ai_and_cannot_override_its_access(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->getJson('/api/ai/credits?plan=pro&unlimited=true&access_required=false')
            ->assertOk()->assertJsonPath('data.purchase_required', true)
            ->assertJsonPath('data.access_required', true)->assertJsonPath('data.remaining', 0)
            ->assertJsonPath('data.weekly_limit', 0)->assertJsonPath('data.unlimited', false);
    }

    public function test_unpaid_chat_returns_402_before_calling_ai_or_creating_messages(): void
    {
        Http::preventStrayRequests();

        $this->actingAs(User::factory()->create())->postJson('/api/ai/chat', ['message' => 'Catat makan 15000'])
            ->assertStatus(402)->assertJsonPath('message', 'Fitur AI memerlukan akses berbayar. Lihat paket di pengaturan.');

        Http::assertNothingSent();
        $this->assertDatabaseCount('ai_usages', 0);
        $this->assertDatabaseCount('ai_messages', 0);
    }

    public function test_unpaid_receipt_scan_returns_402_without_saving_a_photo(): void
    {
        Http::preventStrayRequests();
        Storage::fake('local');

        $this->actingAs(User::factory()->create())->postJson('/api/receipts/scan', [
            'photo' => UploadedFile::fake()->image('struk.jpg'),
        ])->assertStatus(402);

        Http::assertNothingSent();
        $this->assertSame([], Storage::disk('local')->allFiles('receipts'));
        $this->assertDatabaseCount('receipts', 0);
        $this->assertDatabaseCount('ai_usages', 0);
    }

    public function test_chat_works_without_recording_credits_when_monetization_is_disabled(): void
    {
        config(['nara.monetization_enabled' => false, 'services.gemini.key' => 'test-key']);
        Http::preventStrayRequests();
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [[
            'finishReason' => 'STOP', 'content' => ['role' => 'model', 'parts' => [['text' => 'Halo!']]],
        ]]])]);
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/ai/chat', ['message' => 'Halo'])
            ->assertOk()->assertJsonPath('data.message.content', 'Halo!');

        $this->assertDatabaseCount('ai_usages', 0);
        Http::assertSentCount(1);
    }

    public function test_receipt_scan_works_without_recording_credits_when_monetization_is_disabled(): void
    {
        config(['nara.monetization_enabled' => false, 'services.gemini.key' => 'test-key']);
        Storage::fake('local');
        $user = User::factory()->create();
        $data = array_merge(Receipt::factory()->make(['user_id' => $user->id])->extracted, ['is_receipt' => true, 'currency' => 'IDR']);
        Http::preventStrayRequests();
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [[
            'finishReason' => 'STOP', 'content' => ['role' => 'model', 'parts' => [['text' => json_encode($data)]]],
        ]]])]);

        $response = $this->actingAs($user)->postJson('/api/receipts/scan', ['photo' => UploadedFile::fake()->image('struk.jpg')]);

        $response->assertCreated()->assertJsonPath('data.extracted.items.0.name', 'Beras');
        $receipt = Receipt::findOrFail($response->json('data.id'));
        Storage::disk('local')->assertExists($receipt->photo_path);
        $this->assertDatabaseCount('ai_usages', 0);
        Http::assertSentCount(1);
    }

    public function test_monetization_endpoints_return_404_when_disabled(): void
    {
        config(['nara.monetization_enabled' => false]);
        Http::preventStrayRequests();

        $this->getJson('/api/ads/reward/callback')->assertNotFound();

        $this->actingAs(User::factory()->create())->getJson('/api/ai/credits')->assertNotFound();
        $this->getJson('/api/billing')->assertNotFound();
        $this->postJson('/api/billing/google/verify')->assertNotFound();
        $this->postJson('/api/ads/rewards')->assertNotFound();
        $this->getJson('/api/ads/rewards/00000000-0000-4000-8000-000000000001')->assertNotFound();

        Http::assertNothingSent();
    }

    public function test_previous_ad_rewards_cannot_bypass_the_purchase_requirement(): void
    {
        $user = User::factory()->create();
        AdReward::factory()->create(['user_id' => $user->id, 'credits' => 100, 'credited_at' => now()]);
        config(['nara.ads.enabled' => true, 'nara.ads.rewarded_units' => ['old-unit']]);

        $this->actingAs($user)->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 0)
            ->assertJsonPath('data.bonus', 0)->assertJsonPath('data.ads_enabled', false);

        $this->postJson('/api/ads/rewards')->assertStatus(503);
        $this->assertDatabaseCount('ad_rewards', 1);
    }

    public function test_weekly_reset_does_not_unlock_an_unpaid_account(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-11-29T23:59:00+07:00'));
        $user = User::factory()->create();
        $this->actingAs($user)->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 0);

        $this->travelTo(CarbonImmutable::parse('2026-11-30T00:00:00+07:00'));

        $this->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 0)
            ->assertJsonPath('data.access_required', true);
    }

    public function test_manually_managed_data_remains_available_to_unpaid_accounts(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->getJson('/api/transactions')->assertOk();
        $this->getJson('/api/tasks')->assertOk();
        $this->getJson('/api/bills')->assertOk();
    }

    public function test_existing_verified_subscriber_keeps_access_until_the_paid_period_ends(): void
    {
        $this->freezeTime();
        $user = User::factory()->create();
        $subscription = Subscription::factory()->create(['user_id' => $user->id]);
        $this->actingAs($user)->getJson('/api/ai/credits')->assertJsonPath('data.access_required', false);

        $subscription->update(['expires_at' => now()->subSecond()]);

        $this->getJson('/api/ai/credits')->assertJsonPath('data.access_required', true)
            ->assertJsonPath('data.remaining', 0);
    }
}
