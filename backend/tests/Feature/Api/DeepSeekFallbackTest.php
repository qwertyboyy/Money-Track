<?php

namespace Tests\Feature\Api;

use App\Models\Receipt;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DeepSeekFallbackTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.gemini.key' => 'gemini-key', 'services.deepseek.key' => 'deepseek-key']);
        Http::preventStrayRequests();
    }

    public function test_chat_with_tool_call_stays_on_deepseek_after_gemini_quota_runs_out(): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([], 429),
            'api.deepseek.com/*' => Http::sequence()
                ->push(['choices' => [['finish_reason' => 'tool_calls', 'message' => ['content' => '', 'tool_calls' => [
                    ['id' => 'call_1', 'type' => 'function', 'function' => ['name' => 'get_categories', 'arguments' => '{}']],
                ]]]]])
                ->push(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => 'Ini kategorimu.']]]]),
        ]);

        $this->postJson('/api/ai/chat', ['message' => 'Kategori apa saja?'])->assertSuccessful()->assertSee('Ini kategorimu.');

        Http::assertSentCount(3);
        Http::assertSent(fn ($request): bool => str_contains($request->url(), 'deepseek')
            && collect($request['messages'])->contains(fn ($message): bool => $message['role'] === 'tool' && $message['tool_call_id'] === 'call_1'));
    }

    public function test_receipt_photo_is_read_by_deepseek_when_gemini_quota_runs_out(): void
    {
        Storage::fake('local');
        $user = User::factory()->create();
        $data = array_merge(Receipt::factory()->make(['user_id' => $user->id])->extracted, ['is_receipt' => true, 'currency' => 'IDR']);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([], 429),
            'api.deepseek.com/*' => Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => json_encode($data)]]]]),
        ]);

        $this->actingAs($user)->postJson('/api/receipts/scan', ['photo' => UploadedFile::fake()->image('receipt.jpg')])
            ->assertCreated()->assertJsonPath('data.extracted.items.0.name', 'Beras');

        Http::assertSent(fn ($request): bool => str_contains($request->url(), 'deepseek')
            && str_starts_with($request['messages'][1]['content'][1]['image_url']['url'], 'data:image/jpeg;base64,'));
    }

    public function test_failure_of_both_providers_saves_nothing(): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([], 429),
            'api.deepseek.com/*' => Http::response(['error' => ['message' => 'secret-provider-detail']], 402),
        ]);

        $this->postJson('/api/ai/chat', ['message' => 'Halo'])->assertStatus(502)->assertDontSee('secret-provider-detail');

        $this->assertDatabaseCount('ai_messages', 0);
    }
}
