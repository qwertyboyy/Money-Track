<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('pin_hash')->nullable();
            $table->unsignedInteger('pin_version')->default(0);
            $table->unsignedInteger('pin_attempts')->default(0);
            $table->timestamp('pin_blocked_until')->nullable();
        });
        Schema::table('personal_access_tokens', function (Blueprint $table): void {
            $table->unsignedInteger('pin_verified_version')->nullable();
            $table->timestamp('pin_reset_used_at')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('personal_access_tokens', function (Blueprint $table): void {
            $table->dropColumn(['pin_verified_version', 'pin_reset_used_at']);
        });
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['pin_hash', 'pin_version', 'pin_attempts', 'pin_blocked_until']);
        });
    }
};
