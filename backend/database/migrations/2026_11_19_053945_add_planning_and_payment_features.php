<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->decimal('opening_balance', 15, 2)->default(0);
            $table->date('next_income_date')->nullable();
        });
        Schema::create('recurring_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 20);
            $table->string('frequency', 20);
            $table->json('payload');
            $table->date('next_date');
            $table->date('end_date')->nullable();
            $table->unsignedTinyInteger('anchor_day');
            $table->string('timezone', 64)->default('Asia/Jakarta');
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->index(['user_id', 'active', 'next_date']);
        });
        Schema::table('tasks', function (Blueprint $table) {
            $table->foreignId('recurring_schedule_id')->nullable()->constrained()->nullOnDelete();
            $table->date('occurrence_date')->nullable();
            $table->dateTime('remind_at')->nullable();
            $table->boolean('reminder_enabled')->nullable();
            $table->boolean('all_day')->default(true);
            $table->unique(['recurring_schedule_id', 'occurrence_date']);
        });
        Schema::table('transactions', function (Blueprint $table) {
            $table->foreignId('recurring_schedule_id')->nullable()->constrained()->nullOnDelete();
            $table->unique(['recurring_schedule_id', 'transaction_date']);
        });
        Schema::table('debts', function (Blueprint $table) {
            $table->decimal('paid_amount', 15, 2)->default(0);
        });
        DB::table('debts')->where('status', 'paid')->update(['paid_amount' => DB::raw('amount')]);
        Schema::create('debt_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('debt_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transaction_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('amount', 15, 2);
            $table->date('payment_date');
            $table->uuid('request_id')->nullable()->unique();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('debt_payments');
        Schema::table('debts', fn (Blueprint $table) => $table->dropColumn('paid_amount'));
        Schema::table('transactions', function (Blueprint $table) {
            $table->dropUnique(['recurring_schedule_id', 'transaction_date']);
            $table->dropConstrainedForeignId('recurring_schedule_id');
        });
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropUnique(['recurring_schedule_id', 'occurrence_date']);
            $table->dropConstrainedForeignId('recurring_schedule_id');
            $table->dropColumn(['occurrence_date', 'remind_at', 'reminder_enabled', 'all_day']);
        });
        Schema::dropIfExists('recurring_schedules');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['opening_balance', 'next_income_date']));
    }
};
