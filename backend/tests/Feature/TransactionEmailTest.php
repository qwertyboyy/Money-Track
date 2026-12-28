<?php

namespace Tests\Feature;

use App\Mail\TransactionRecorded;
use App\Models\Category;
use App\Models\Receipt;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class TransactionEmailTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_financial_input_queues_mail_to_the_owner_from_the_nara_address(): void
    {
        config(['nara.transaction_emails.enabled' => true]);
        Mail::fake();
        $user = User::factory()->create();
        $other = User::factory()->create();
        Category::factory()->create(['user_id' => $user->id, 'name' => 'Makan', 'type' => 'expense']);

        $this->actingAs($user)->postJson('/api/transactions', ['user_id' => $other->id, 'type' => 'expense', 'amount' => 25000,
            'category' => 'Makan', 'transaction_date' => now()->toDateString(), 'description' => 'Makan siang'])->assertCreated();

        Mail::assertQueued(TransactionRecorded::class, fn ($mail): bool => $mail->hasTo($user->email)
            && ! $mail->hasTo($other->email) && $mail->envelope()->from->address === 'notif.nara@gmail.com'
            && $mail->details['amount'] === '25000.00' && $mail->afterCommit === true);
        Mail::assertQueuedCount(1);
    }

    public function test_receipt_confirmation_emails_items_once_even_if_confirmation_is_retried(): void
    {
        config(['nara.transaction_emails.enabled' => true]);
        Mail::fake();
        $user = User::factory()->create();
        $receipt = Receipt::factory()->create(['user_id' => $user->id]);
        Category::factory()->create(['user_id' => $user->id, 'name' => 'Belanja', 'type' => 'expense']);
        $data = array_merge($receipt->extracted, ['category' => 'Belanja']);

        $this->actingAs($user)->postJson('/api/receipts/'.$receipt->id.'/confirm', $data)->assertOk();
        $this->postJson('/api/receipts/'.$receipt->id.'/confirm', $data)->assertOk();

        Mail::assertQueued(TransactionRecorded::class, fn ($mail): bool => $mail->hasTo($user->email)
            && $mail->details['receipt']['items'][0]['name'] === 'Beras');
        Mail::assertQueuedCount(1);
    }

    public function test_task_input_does_not_send_financial_email(): void
    {
        config(['nara.transaction_emails.enabled' => true]);
        Mail::fake();

        Task::factory()->create();

        Mail::assertNothingQueued();
    }

    public function test_disabled_email_and_failed_validation_do_not_queue_messages(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        Transaction::factory()->create(['user_id' => $user->id]);
        config(['nara.transaction_emails.enabled' => true]);

        $this->actingAs($user)->postJson('/api/transactions', ['amount' => -1])->assertUnprocessable();

        Mail::assertNothingQueued();
    }

    public function test_mail_content_escapes_user_data_and_contains_the_receipt_items(): void
    {
        $mail = new TransactionRecorded(['id' => 1, 'name' => '<script>alert(1)</script>', 'updated' => false,
            'type' => 'expense', 'amount' => '30000.00', 'category' => 'Belanja', 'description' => 'Belanja rumah',
            'transaction_date' => '2026-11-23', 'receipt' => ['items' => [['name' => 'Beras <img src=x onerror=alert(1)>',
                'quantity' => 2, 'unit_price' => 15000, 'total' => 30000]]]]);

        $html = $mail->render();

        $this->assertStringContainsString('Beras', $html);
        $this->assertStringContainsString('30.000,00', $html);
        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);
        $this->assertStringNotContainsString('<img src=x onerror=alert(1)>', $html);
    }
}
