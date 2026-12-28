<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class TransactionRecorded extends Mailable implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public array $backoff = [30, 120, 600];

    /** @param array<string, mixed> $details */
    public function __construct(public array $details) {}

    public function envelope(): Envelope
    {
        return new Envelope(from: new Address(config('nara.transaction_emails.from'), 'NARA'),
            subject: 'NARA - Transaksi '.($this->details['updated'] ? 'diperbarui' : 'tersimpan').' #'.$this->details['id']);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.transactions.recorded');
    }
}
