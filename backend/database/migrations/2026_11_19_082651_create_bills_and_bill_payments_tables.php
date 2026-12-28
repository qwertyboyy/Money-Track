<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bills', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->decimal('amount', 15, 2)->nullable();
            $table->string('frequency', 20)->default('monthly');
            $table->date('start_date');
            $table->string('reminder_time', 5)->default('09:00');
            $table->string('timezone', 64)->default('Asia/Jakarta');
            $table->boolean('reminder_enabled')->default(true);
            $table->boolean('active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'active']);
        });
        Schema::create('bill_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bill_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transaction_id')->nullable()->constrained()->nullOnDelete();
            $table->date('due_date');
            $table->date('payment_date');
            $table->decimal('amount', 15, 2);
            $table->timestamps();
            $table->unique(['bill_id', 'due_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bill_payments');
        Schema::dropIfExists('bills');
    }
};
