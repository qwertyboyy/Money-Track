<?php

namespace Tests\Feature\Api;

use App\Models\AiConversation;
use App\Models\AiMessage;
use App\Models\Category;
use App\Models\Debt;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AiChatApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.gemini.key' => 'test-key', 'services.gemini.model' => 'gemini-3.6-flash']);
        Http::preventStrayRequests();
    }

    /** @return array<string, array{string, string}> */
    public static function protectedEndpoints(): array
    {
        return [
            'chat' => ['post', '/api/ai/chat'],
            'list' => ['get', '/api/ai/conversations'],
            'detail' => ['get', '/api/ai/conversations/1'],
            'delete' => ['delete', '/api/ai/conversations/1'],
            'confirm' => ['post', '/api/ai/messages/1/confirm'],
        ];
    }

    #[DataProvider('protectedEndpoints')]
    public function test_returns_401_without_authentication(string $method, string $url): void
    {
        $this->{$method.'Json'}($url)->assertUnauthorized();
    }

    public function test_chat_persists_messages_and_continues_owned_conversation(): void
    {
        $user = User::factory()->create();
        $conversation = AiConversation::factory()->for($user)->create();
        AiMessage::factory()->for($conversation, 'conversation')->create(['role' => 'user', 'content' => 'Halo']);
        AiMessage::factory()->for($conversation, 'conversation')->create(['role' => 'assistant', 'content' => 'Ada yang bisa dibantu?']);
        Sanctum::actingAs($user);
        Http::fake(['*' => Http::response($this->reply('Silakan ceritakan tugas Anda.'))]);

        $this->postJson('/api/ai/chat', ['message' => 'Bantu atur tugas', 'conversation_id' => $conversation->id])
            ->assertOk()->assertJsonPath('data.conversation_id', $conversation->id)
            ->assertJsonPath('data.message.content', 'Silakan ceritakan tugas Anda.')
            ->assertJsonPath('data.message.action', null);

        $this->assertDatabaseCount('ai_conversations', 1);
        $this->assertDatabaseCount('ai_messages', 4);
        Http::assertSent(fn (Request $request) => $request->hasHeader('x-goog-api-key', 'test-key')
            && $request['contents'][0]['parts'][0]['text'] === 'Halo'
            && $request['contents'][2]['parts'][0]['text'] === 'Bantu atur tugas');
    }

    public function test_returns_404_for_another_users_conversation_without_calling_gemini(): void
    {
        $conversation = AiConversation::factory()->create();
        Sanctum::actingAs(User::factory()->create());
        Http::fake();

        $this->postJson('/api/ai/chat', ['message' => 'Halo', 'conversation_id' => $conversation->id])->assertNotFound();
        $this->getJson('/api/ai/conversations/'.$conversation->id)->assertNotFound();
        $this->deleteJson('/api/ai/conversations/'.$conversation->id)->assertNotFound();

        $this->assertModelExists($conversation);
        Http::assertNothingSent();
    }

    /** @return array<string, array{array<string, mixed>, string}> */
    public static function invalidMessages(): array
    {
        return [
            'missing' => [[], 'message'],
            'blank' => [['message' => '   '], 'message'],
            'wrong type' => [['message' => []], 'message'],
            'too long' => [['message' => str_repeat('a', 4001)], 'message'],
            'invalid conversation' => [['message' => 'Halo', 'conversation_id' => -1], 'conversation_id'],
        ];
    }

    #[DataProvider('invalidMessages')]
    public function test_returns_422_for_invalid_input(array $payload, string $field): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake();

        $this->postJson('/api/ai/chat', $payload)->assertUnprocessable()
            ->assertJsonPath('message', 'Data yang diberikan tidak valid.')
            ->assertJsonValidationErrors($field);

        Http::assertNothingSent();
        $this->assertDatabaseCount('ai_messages', 0);
    }

    public function test_returns_503_when_key_is_missing(): void
    {
        config(['services.gemini.key' => '']);
        Sanctum::actingAs(User::factory()->create());
        Http::fake();

        $this->postJson('/api/ai/chat', ['message' => 'Halo'])->assertServiceUnavailable()
            ->assertJsonPath('message', 'AI belum dikonfigurasi. Isi GEMINI_API_KEY di backend.');

        Http::assertNothingSent();
        $this->assertDatabaseCount('ai_conversations', 0);
    }

    /** @return array<string, array{int, array<string, mixed>, int}> */
    public static function providerFailures(): array
    {
        return [
            'quota' => [429, ['error' => ['message' => 'secret-provider-detail']], 503],
            'server' => [500, ['error' => ['message' => 'secret-provider-detail']], 502],
            'bad key' => [403, [], 502],
            'malformed' => [200, [], 502],
            'blocked' => [200, ['promptFeedback' => ['blockReason' => 'SAFETY']], 502],
            'truncated' => [200, ['candidates' => [['finishReason' => 'MAX_TOKENS', 'content' => ['parts' => [['text' => 'Partial']]]]]], 502],
            'empty text' => [200, ['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => '']]]]]], 502],
        ];
    }

    #[DataProvider('providerFailures')]
    public function test_provider_errors_do_not_persist_partial_chat(int $upstreamStatus, array $body, int $status): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake(['*' => Http::response($body, $upstreamStatus)]);

        $this->postJson('/api/ai/chat', ['message' => 'Halo'])->assertStatus($status)
            ->assertJsonPath('success', false)->assertDontSee('secret-provider-detail');

        Http::assertSentCount(1);
        $this->assertDatabaseCount('ai_conversations', 0);
        $this->assertDatabaseCount('ai_messages', 0);
    }

    public function test_connection_failure_returns_504_and_releases_chat_lock(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        Http::fake(['*' => Http::failedConnection()]);

        $this->postJson('/api/ai/chat', ['message' => 'Halo'])->assertStatus(504)
            ->assertJsonPath('message', 'Backend tidak dapat terhubung ke layanan AI. Coba lagi sebentar.');

        Http::assertSentCount(1);
        $lock = Cache::lock('ai-chat:user:'.$user->id, 90);
        $this->assertTrue($lock->get());
        $lock->release();
        $this->assertDatabaseCount('ai_messages', 0);
    }

    /** @return array<string, array{?int, string}> */
    public static function connectionFailures(): array
    {
        return [
            'timeout' => [28, 'AI belum merespons dalam batas waktu. Coba kirim pesan lagi.'],
            'dns' => [6, 'Backend tidak dapat terhubung ke layanan AI. Coba lagi sebentar.'],
            'unreachable' => [7, 'Backend tidak dapat terhubung ke layanan AI. Coba lagi sebentar.'],
            'tls' => [60, 'Backend tidak dapat terhubung ke layanan AI. Coba lagi sebentar.'],
            'unknown transport' => [null, 'Backend tidak dapat terhubung ke layanan AI. Coba lagi sebentar.'],
        ];
    }

    #[DataProvider('connectionFailures')]
    public function test_connection_failure_returns_504_with_safe_diagnostics(?int $errno, string $message): void
    {
        Sanctum::actingAs(User::factory()->create());
        config(['services.gemini.connect_timeout' => 10, 'services.gemini.timeout' => 45]);
        Log::spy();
        $url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent';
        $detail = $errno === null ? 'Transport failed' : 'cURL error '.$errno.':';
        Http::fake([$url => Http::failedConnection($detail.' private-message test-key')]);

        $this->postJson('/api/ai/chat', ['message' => 'private-message'])->assertStatus(504)
            ->assertJsonPath('message', $message)->assertDontSee('test-key');

        Log::shouldHaveReceived('warning')->once()->with('Gemini API connection failed.', [
            'model' => 'gemini-3.6-flash',
            'curl_errno' => $errno,
            'connect_timeout' => 10,
            'timeout' => 45,
        ]);
        Http::assertSentCount(1);
        $this->assertDatabaseCount('ai_conversations', 0);
        $this->assertDatabaseCount('ai_messages', 0);
    }

    public function test_explains_per_minute_rate_limit(): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake(['*' => Http::response([
            'error' => [
                'status' => 'RESOURCE_EXHAUSTED',
                'details' => [
                    ['violations' => [['quotaId' => 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier']]],
                    ['retryDelay' => '42s'],
                ],
            ],
        ], 429)]);

        $this->postJson('/api/ai/chat', ['message' => 'Halo'])
            ->assertServiceUnavailable()
            ->assertJsonPath('message', 'Batas penggunaan AI per menit tercapai. Tunggu sekitar 42s lalu coba lagi.');
    }

    public function test_explains_daily_quota_limit(): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake(['*' => Http::response([
            'error' => [
                'status' => 'RESOURCE_EXHAUSTED',
                'details' => [['violations' => [['quotaId' => 'GenerateRequestsPerDayPerProjectPerModel-FreeTier']]]],
            ],
        ], 429)]);

        $this->postJson('/api/ai/chat', ['message' => 'Halo'])
            ->assertServiceUnavailable()
            ->assertJsonPath('message', 'Kuota AI harian untuk project ini sudah habis. Coba lagi setelah kuota harian direset.');
    }

    public function test_parallel_chat_returns_409(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        Http::fake();
        $lock = Cache::lock('ai-chat:user:'.$user->id, 90);
        $lock->get();

        try {
            $this->postJson('/api/ai/chat', ['message' => 'Halo'])->assertConflict();
            Http::assertNothingSent();
        } finally {
            $lock->release();
        }
    }

    public function test_financial_tool_calculates_only_authenticated_users_data(): void
    {
        $user = User::factory()->create();
        Transaction::factory()->for($user)->create(['type' => 'income', 'amount' => 100000, 'transaction_date' => '2026-09-02']);
        Transaction::factory()->for($user)->create(['type' => 'expense', 'amount' => 35000, 'transaction_date' => '2026-09-03']);
        Transaction::factory()->create(['type' => 'income', 'amount' => 999999, 'transaction_date' => '2026-09-02']);
        Sanctum::actingAs($user);
        Http::fake(['*' => Http::sequence()
            ->push($this->toolReply('get_financial_summary', ['date_from' => '2026-09-01', 'date_to' => '2026-09-30']))
            ->push($this->reply('Saldo Anda Rp65.000.'))]);

        $this->postJson('/api/ai/chat', ['message' => 'Saldo September?'])->assertOk()
            ->assertJsonPath('data.message.content', 'Saldo Anda Rp65.000.');

        Http::assertSent(fn (Request $request) => data_get($request->data(), 'contents.2.parts.0.functionResponse.response.balance') === 65000.0);
    }

    public function test_empty_tool_arguments_are_forwarded_to_gemini_as_json_object(): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake(['*' => Http::sequence()
            ->push($this->toolReply('get_categories', []))
            ->push($this->reply('Kategori berhasil dibaca.'))]);

        $this->postJson('/api/ai/chat', ['message' => 'Apa kategori saya?'])->assertOk();

        Http::assertSent(fn (Request $request) => is_object(data_get($request->data(), 'contents.1.parts.0.functionCall.args')));
    }

    public function test_transaction_proposal_requires_confirmation_and_is_saved_once(): void
    {
        $user = User::factory()->create();
        Category::factory()->for($user)->create(['type' => 'expense', 'name' => 'Makanan']);
        Sanctum::actingAs($user);
        Http::fake(['*' => Http::response($this->toolReply('create_transaction', $this->transactionData()))]);

        $response = $this->postJson('/api/ai/chat', ['message' => 'Makan 35 ribu'])->assertOk()
            ->assertJsonPath('data.message.action.status', 'pending');
        $this->assertDatabaseCount('transactions', 0);
        $messageId = $response->json('data.message.id');
        $this->postJson('/api/ai/messages/'.$messageId.'/confirm', ['confirmed' => true])->assertOk()
            ->assertJsonPath('data.action.status', 'confirmed');
        $this->postJson('/api/ai/messages/'.$messageId.'/confirm', ['confirmed' => true])->assertOk();

        $this->assertDatabaseCount('transactions', 1);
        $this->assertDatabaseHas('transactions', ['user_id' => $user->id, 'amount' => 35000, 'category' => 'Makanan']);
        Http::assertSentCount(1);
    }

    public function test_task_confirmation_uses_task_service_and_creates_audit_log(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        Http::fake(['*' => Http::response($this->toolReply('create_task', ['title' => 'Laporan', 'deadline' => '2026-09-10']))]);

        $messageId = $this->postJson('/api/ai/chat', ['message' => 'Besok buat laporan'])->assertOk()->json('data.message.id');
        $this->assertDatabaseCount('tasks', 0);
        $this->postJson('/api/ai/messages/'.$messageId.'/confirm', ['confirmed' => true])->assertOk();

        $this->assertDatabaseHas('tasks', ['user_id' => $user->id, 'title' => 'Laporan', 'status' => 'TODO', 'progress' => 0]);
        $this->assertDatabaseHas('task_logs', ['user_id' => $user->id, 'action' => 'created']);
        Http::assertSentCount(1);
    }

    /** @return array<string, array{string, string}> */
    public static function debtTypes(): array
    {
        return [
            'user owes another person' => ['debt', 'Saya berhutang kepada Andi 100 ribu'],
            'another person owes user' => ['receivable', 'Budi berhutang kepada saya 100 ribu'],
        ];
    }

    #[DataProvider('debtTypes')]
    public function test_debt_proposal_requires_confirmation_and_is_saved_once(string $type, string $prompt): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        Http::fake(['*' => Http::response($this->toolReply('create_debt', [
            'person_name' => $type === 'debt' ? 'Andi' : 'Budi',
            'type' => $type,
            'amount' => 100000,
            'description' => 'Pinjaman',
            'due_date' => '2026-09-20',
        ]))]);

        $response = $this->postJson('/api/ai/chat', ['message' => $prompt])->assertOk()
            ->assertJsonPath('data.message.action.name', 'create_debt')
            ->assertJsonPath('data.message.action.status', 'pending');

        $this->assertDatabaseCount('debts', 0);
        $messageId = $response->json('data.message.id');
        $this->postJson('/api/ai/messages/'.$messageId.'/confirm', ['confirmed' => true])->assertOk()
            ->assertJsonPath('data.action.status', 'confirmed');
        $this->postJson('/api/ai/messages/'.$messageId.'/confirm', ['confirmed' => true])->assertOk();

        $this->assertDatabaseCount('debts', 1);
        $this->assertDatabaseHas('debts', [
            'user_id' => $user->id,
            'type' => $type,
            'amount' => 100000,
            'status' => 'pending',
        ]);
        Http::assertSentCount(1);
    }

    public function test_cancelled_proposal_cannot_be_saved_and_other_users_cannot_confirm(): void
    {
        $user = User::factory()->create();
        $conversation = AiConversation::factory()->for($user)->create();
        $message = AiMessage::factory()->for($conversation, 'conversation')->create([
            'role' => 'assistant',
            'metadata' => ['action' => ['name' => 'create_task', 'data' => ['title' => 'Laporan'], 'status' => 'pending', 'result' => null]],
        ]);
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/ai/messages/'.$message->id.'/confirm', ['confirmed' => true])->assertNotFound();
        Sanctum::actingAs($user);

        $this->postJson('/api/ai/messages/'.$message->id.'/confirm', ['confirmed' => false])
            ->assertOk()->assertJsonPath('data.action.status', 'cancelled');
        $this->postJson('/api/ai/messages/'.$message->id.'/confirm', ['confirmed' => true])
            ->assertOk()->assertJsonPath('data.action.status', 'cancelled');

        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_confirmation_revalidates_category_and_requires_explicit_decision(): void
    {
        $user = User::factory()->create();
        $conversation = AiConversation::factory()->for($user)->create();
        $message = AiMessage::factory()->for($conversation, 'conversation')->create([
            'role' => 'assistant',
            'metadata' => ['action' => ['name' => 'create_transaction', 'data' => $this->transactionData(), 'status' => 'pending', 'result' => null]],
        ]);
        Sanctum::actingAs($user);

        $this->postJson('/api/ai/messages/'.$message->id.'/confirm', [])->assertUnprocessable()->assertJsonValidationErrors('confirmed');
        $this->postJson('/api/ai/messages/'.$message->id.'/confirm', ['confirmed' => true])
            ->assertUnprocessable()->assertJsonValidationErrors('category');

        $this->assertDatabaseCount('transactions', 0);
        $this->assertSame('pending', $message->fresh()->metadata['action']['status']);
    }

    public function test_invalid_tool_arguments_are_returned_to_gemini_without_writes(): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake(['*' => Http::sequence()
            ->push($this->toolReply('create_transaction', $this->transactionData() + ['user_id' => 999]))
            ->push($this->reply('Mohon pilih kategori yang tersedia.'))]);

        $this->postJson('/api/ai/chat', ['message' => 'Catat makan'])->assertOk()->assertJsonPath('data.message.action', null);

        Http::assertSent(fn (Request $request) => data_get($request->data(), 'contents.2.parts.0.functionResponse.response.error') !== null);
        $this->assertDatabaseCount('transactions', 0);
    }

    public function test_unknown_tool_loop_is_bounded(): void
    {
        Sanctum::actingAs(User::factory()->create());
        Http::fake(['*' => Http::response($this->toolReply('run_sql', ['sql' => 'DROP TABLE users']))]);

        $this->postJson('/api/ai/chat', ['message' => 'Halo'])->assertStatus(502);

        Http::assertSentCount(4);
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('ai_messages', 0);
    }

    public function test_history_is_scoped_paginated_and_can_be_deleted(): void
    {
        $user = User::factory()->create();
        $conversation = AiConversation::factory()->for($user)->create();
        AiConversation::factory()->create();
        AiMessage::factory()->count(52)->for($conversation, 'conversation')->create(['role' => 'user']);
        Sanctum::actingAs($user);

        $this->getJson('/api/ai/conversations')->assertOk()->assertJsonCount(1, 'data.items');
        $response = $this->getJson('/api/ai/conversations/'.$conversation->id)->assertOk()
            ->assertJsonCount(50, 'data.messages')->assertJsonPath('data.meta.has_more', true);
        $this->getJson('/api/ai/conversations/'.$conversation->id.'?before_id='.$response->json('data.meta.next_before_id'))
            ->assertOk()->assertJsonCount(2, 'data.messages')->assertJsonPath('data.meta.has_more', false);
        $this->deleteJson('/api/ai/conversations/'.$conversation->id)->assertOk();

        $this->assertModelMissing($conversation);
        $this->assertDatabaseCount('ai_messages', 0);
        $this->assertDatabaseCount('ai_conversations', 1);
    }

    /** @return array<string, array{string, array<string, mixed>, string, mixed}> */
    public static function readTools(): array
    {
        return [
            'transactions' => ['get_transactions', [], 'items.0.amount', '35000.00'],
            'categories' => ['get_categories', [], 'items.0.name', 'Makanan'],
            'expenses' => ['get_expenses_by_category', [], 'items.0.total', 35000],
            'debts' => ['get_debts', [], 'items.0.person_name', 'Andi'],
            'tasks' => ['get_tasks', ['view' => 'all'], 'items.0.title', 'Laporan'],
            'today' => ['get_tasks', ['view' => 'today'], 'items.0.title', 'Laporan'],
            'overdue' => ['get_tasks', ['view' => 'overdue'], 'items.0.title', 'Laporan'],
            'productivity' => ['get_productivity_summary', [], 'by_status.0.total', 1],
        ];
    }

    #[DataProvider('readTools')]
    public function test_read_tools_use_owned_data(string $tool, array $args, string $path, mixed $expected): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-09-09 12:00:00'));
        $user = User::factory()->create();
        $other = User::factory()->create();
        Category::factory()->for($user)->create(['name' => 'Makanan', 'type' => 'expense']);
        Category::factory()->for($other)->create(['name' => 'PRIVATE', 'type' => 'expense']);
        Transaction::factory()->for($user)->create(['type' => 'expense', 'amount' => 35000, 'category' => 'Makanan', 'transaction_date' => '2026-09-09']);
        Transaction::factory()->for($other)->create(['type' => 'expense', 'amount' => 999999, 'category' => 'PRIVATE', 'transaction_date' => '2026-09-09']);
        Task::factory()->for($user)->create(['title' => 'Laporan', 'status' => 'TODO', 'deadline' => '2026-09-09 08:00:00']);
        Task::factory()->for($other)->create(['title' => 'PRIVATE', 'status' => 'TODO', 'deadline' => '2026-09-09 08:00:00']);
        Debt::factory()->for($user)->create(['person_name' => 'Andi', 'status' => 'pending']);
        Debt::factory()->for($other)->create(['person_name' => 'PRIVATE', 'status' => 'pending']);
        Sanctum::actingAs($user);
        Http::fake(['*' => Http::sequence()->push($this->toolReply($tool, $args))->push($this->reply('Berikut ringkasannya.'))]);

        $this->postJson('/api/ai/chat', ['message' => 'Lihat ringkasan'])->assertOk();

        Http::assertSent(function (Request $request) use ($path, $expected): bool {
            $result = data_get($request->data(), 'contents.2.parts.0.functionResponse.response');

            return is_array($result) && data_get($result, $path) === $expected && ! str_contains(json_encode($result), 'PRIVATE');
        });
    }

    public function test_rejects_multiple_write_proposals_without_saving(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $response = $this->toolReply('create_task', ['title' => 'Satu']);
        $response['candidates'][0]['content']['parts'][] = ['functionCall' => ['name' => 'create_task', 'args' => ['title' => 'Dua']]];
        Http::fake(['*' => Http::response($response)]);

        $this->postJson('/api/ai/chat', ['message' => 'Buat dua tugas'])->assertStatus(502);

        $this->assertDatabaseCount('tasks', 0);
        $this->assertDatabaseCount('ai_messages', 0);
        Http::assertSentCount(1);
    }

    public function test_task_tool_limits_results_and_reports_truncation(): void
    {
        $user = User::factory()->create();
        Task::factory()->count(31)->for($user)->create();
        Sanctum::actingAs($user);
        Http::fake(['*' => Http::sequence()->push($this->toolReply('get_tasks', []))->push($this->reply('Ada 31 tugas, berikut 30 di antaranya.'))]);

        $this->postJson('/api/ai/chat', ['message' => 'Semua tugas'])->assertOk();

        Http::assertSent(fn (Request $request) => data_get($request->data(), 'contents.2.parts.0.functionResponse.response.total') === 31
            && data_get($request->data(), 'contents.2.parts.0.functionResponse.response.truncated') === true
            && count(data_get($request->data(), 'contents.2.parts.0.functionResponse.response.items', [])) === 30);
    }

    /** @return array<string, mixed> */
    private function reply(string $text): array
    {
        return ['candidates' => [['finishReason' => 'STOP', 'content' => ['role' => 'model', 'parts' => [['text' => $text]]]]]];
    }

    /** @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    private function toolReply(string $name, array $args): array
    {
        return ['candidates' => [['finishReason' => 'STOP', 'content' => ['role' => 'model', 'parts' => [
            ['functionCall' => ['name' => $name, 'args' => $args], 'thoughtSignature' => 'opaque-signature'],
        ]]]]];
    }

    /** @return array<string, mixed> */
    private function transactionData(): array
    {
        return ['type' => 'expense', 'amount' => 35000, 'category' => 'Makanan', 'transaction_date' => '2026-09-09'];
    }
}
