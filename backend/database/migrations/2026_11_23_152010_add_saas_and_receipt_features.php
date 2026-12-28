<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('provider')->default('google_play');
            $table->string('product_id');
            $table->text('purchase_token');
            $table->string('token_hash', 64)->unique();
            $table->string('state');
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('verified_at');
            $table->timestamps();
        });
        Schema::create('ai_usages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('period_start');
            $table->string('kind', 20);
            $table->string('funding', 20);
            $table->string('status', 20)->default('pending');
            $table->timestamps();
            $table->index(['user_id', 'period_start', 'funding', 'status']);
        });
        Schema::create('ad_rewards', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('period_start');
            $table->unsignedInteger('credits');
            $table->string('transaction_id')->nullable()->unique();
            $table->timestamp('credited_at')->nullable();
            $table->timestamp('expires_at');
            $table->timestamps();
            $table->index(['user_id', 'period_start', 'credited_at']);
        });
        Schema::table('transactions', function (Blueprint $table) {
            $table->json('receipt_details')->nullable();
        });
        Schema::create('receipts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('photo_path');
            $table->json('extracted');
            $table->foreignId('transaction_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('receipts');
        Schema::table('transactions', fn (Blueprint $table) => $table->dropColumn('receipt_details'));
        Schema::dropIfExists('ad_rewards');
        Schema::dropIfExists('ai_usages');
        Schema::dropIfExists('subscriptions');
    }
};
