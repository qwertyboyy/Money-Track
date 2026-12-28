<?php

namespace Tests\Feature\Api;

use App\Models\AiUsage;
use App\Models\Category;
use App\Models\Receipt;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ReceiptApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_scan_requires_authentication(): void
    {
        $this->postJson('/api/receipts/scan')->assertUnauthorized();
    }

    public function test_scan_stores_a_private_draft_with_line_items_and_uses_the_shared_ai_credit(): void
    {
        Storage::fake('local');
        Http::preventStrayRequests();
        config(['services.gemini.key' => 'test-key']);
        $user = User::factory()->create();
        $draft = Receipt::factory()->make(['user_id' => $user->id])->extracted;
        $data = array_merge($draft, ['is_receipt' => true, 'currency' => 'IDR']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [[
            'finishReason' => 'STOP', 'content' => ['role' => 'model', 'parts' => [['text' => json_encode($data)]]],
        ]]])]);

        $response = $this->actingAs($user)->postJson('/api/receipts/scan', ['photo' => UploadedFile::fake()->image('receipt.jpg')]);

        $response->assertCreated()->assertJsonPath('data.extracted.items.0.name', 'Beras')->assertJsonPath('data.transaction_id', null);
        $receipt = Receipt::findOrFail($response->json('data.id'));
        Storage::disk('local')->assertExists($receipt->photo_path);
        $this->assertDatabaseCount('transactions', 0);
        $this->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 4);
        $this->get('/api/receipts/'.$receipt->id.'/photo')->assertOk()->assertHeader('Cache-Control', 'no-store, private');
        Http::assertSent(fn ($request): bool => isset($request['contents'][0]['parts'][0]['inlineData']['data'])
            && $request['generationConfig']['responseMimeType'] === 'application/json' && ! isset($request['tools']));
    }

    public function test_unreadable_receipt_refunds_credit_and_stores_no_photo_or_transaction(): void
    {
        Storage::fake('local');
        config(['services.gemini.key' => 'test-key']);
        Http::preventStrayRequests();
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [[
            'finishReason' => 'STOP', 'content' => ['parts' => [['text' => '{"is_receipt":false}']]],
        ]]])]);
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/receipts/scan', ['photo' => UploadedFile::fake()->image('blur.jpg')])->assertUnprocessable();
        $this->getJson('/api/ai/credits')->assertJsonPath('data.remaining', 5);
        $this->assertDatabaseCount('receipts', 0);
        $this->assertDatabaseCount('transactions', 0);
        $this->assertSame([], Storage::disk('local')->allFiles('receipts'));
    }

    public function test_empty_credit_blocks_scanning_before_upload_or_provider_work(): void
    {
        Storage::fake('local');
        Http::preventStrayRequests();
        $user = User::factory()->create();
        AiUsage::factory()->count(5)->create(['user_id' => $user->id]);

        $this->actingAs($user)->postJson('/api/receipts/scan', ['photo' => UploadedFile::fake()->image('receipt.jpg')])->assertStatus(402);

        Http::assertNothingSent();
        $this->assertDatabaseCount('receipts', 0);
        $this->assertSame([], Storage::disk('local')->allFiles('receipts'));
    }

    public function test_confirm_saves_one_transaction_with_items_and_is_idempotent_without_an_extra_credit(): void
    {
        $user = User::factory()->create();
        $receipt = Receipt::factory()->create(['user_id' => $user->id]);
        Category::factory()->create(['user_id' => $user->id, 'type' => 'expense', 'name' => 'Belanja']);
        $data = array_merge($receipt->extracted, ['category' => 'Belanja']);

        $response = $this->actingAs($user)->postJson('/api/receipts/'.$receipt->id.'/confirm', $data);
        $response->assertOk()->assertJsonPath('data.amount', 30000)->assertJsonPath('data.receipt.items.0.name', 'Beras');
        $this->postJson('/api/receipts/'.$receipt->id.'/confirm', $data)->assertJsonPath('data.id', $response->json('data.id'));

        $this->assertDatabaseCount('transactions', 1);
        $this->assertDatabaseHas('receipts', ['id' => $receipt->id, 'transaction_id' => $response->json('data.id')]);
        $this->assertDatabaseCount('ai_usages', 0);
    }

    public function test_total_mismatch_does_not_record_an_incorrect_amount(): void
    {
        $user = User::factory()->create();
        $receipt = Receipt::factory()->create(['user_id' => $user->id]);
        Category::factory()->create(['user_id' => $user->id, 'type' => 'expense', 'name' => 'Belanja']);
        $data = array_merge($receipt->extracted, ['category' => 'Belanja', 'total' => 999]);

        $this->actingAs($user)->postJson('/api/receipts/'.$receipt->id.'/confirm', $data)->assertUnprocessable()->assertJsonValidationErrors('total');

        $this->assertDatabaseCount('transactions', 0);
        $this->assertNull($receipt->refresh()->transaction_id);
    }

    public function test_another_user_cannot_read_the_photo_or_confirm_a_receipt(): void
    {
        $receipt = Receipt::factory()->create();
        $user = User::factory()->create();
        Category::factory()->create(['user_id' => $user->id, 'type' => 'expense', 'name' => 'Belanja']);
        $this->actingAs($user)->getJson('/api/receipts/'.$receipt->id)->assertNotFound();
        $this->getJson('/api/receipts/'.$receipt->id.'/photo')->assertNotFound();
        $this->postJson('/api/receipts/'.$receipt->id.'/confirm', array_merge($receipt->extracted, ['category' => 'Belanja']))->assertNotFound();

        $this->assertDatabaseCount('transactions', 0);
    }

    public function test_receipt_transaction_amount_cannot_be_changed_without_its_item_details(): void
    {
        $user = User::factory()->create();
        Category::factory()->create(['user_id' => $user->id, 'type' => 'expense', 'name' => 'Belanja']);
        $receipt = Receipt::factory()->create(['user_id' => $user->id]);
        $transaction = Transaction::factory()->create(['user_id' => $user->id, 'amount' => 30000,
            'type' => 'expense', 'category' => 'Belanja', 'receipt_details' => $receipt->extracted]);

        $this->actingAs($user)->putJson('/api/transactions/'.$transaction->id, ['type' => 'expense', 'amount' => 1,
            'category' => 'Belanja', 'transaction_date' => now()->toDateString()])->assertUnprocessable();

        $this->assertSame('30000.00', $transaction->refresh()->amount);
    }

    public function test_invalid_and_oversized_uploads_do_not_consume_credits(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->postJson('/api/receipts/scan')->assertUnprocessable()->assertJsonValidationErrors('photo');
        $this->postJson('/api/receipts/scan', ['photo' => UploadedFile::fake()->create('receipt.pdf')])->assertUnprocessable();
        $this->postJson('/api/receipts/scan', ['photo' => UploadedFile::fake()->image('large.jpg')->size(6145)])->assertUnprocessable();

        $this->assertDatabaseCount('ai_usages', 0);
    }
}
