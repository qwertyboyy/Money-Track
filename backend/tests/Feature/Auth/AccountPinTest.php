<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Hash;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class AccountPinTest extends TestCase
{
    use LazilyRefreshDatabase;

    private function token(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    public function test_pin_endpoints_require_login_and_return_401(): void
    {
        $this->getJson('/api/account/pin')->assertUnauthorized();
        $this->putJson('/api/account/pin', ['pin' => '012345'])->assertUnauthorized();
        $this->postJson('/api/account/pin/verify', ['pin' => '012345'])->assertUnauthorized();
        $this->postJson('/api/account/pin/reset', ['pin' => '012345'])->assertUnauthorized();
    }

    public function test_first_pin_is_hashed_and_not_exposed_in_profile_or_login(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('HP')->plainTextToken;

        $this->token($token)->getJson('/api/account/pin')->assertOk()->assertJsonPath('data.configured', false);
        $this->token($token)->putJson('/api/account/pin', ['pin' => '012345'])
            ->assertOk()->assertJsonPath('data.configured', true)->assertJsonPath('data.verified', true)
            ->assertHeader('Cache-Control', 'no-store, private');

        $this->assertTrue(Hash::driver('argon2id')->check('012345', $user->fresh()->pin_hash));
        $this->assertStringStartsWith('$argon2id$', $user->fresh()->pin_hash);
        $this->token($token)->getJson('/api/user')->assertOk()->assertJsonMissingPath('data.pin_hash')
            ->assertJsonMissingPath('data.pin_attempts')->assertJsonMissingPath('data.pin_version');
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()->assertJsonMissingPath('data.user.pin_hash');
    }

    public function test_reinstall_and_new_login_keep_the_account_pin_and_require_verification(): void
    {
        $user = User::factory()->create();
        $first = $user->createToken('Instalasi lama')->plainTextToken;
        $this->token($first)->putJson('/api/account/pin', ['pin' => '482916'])->assertOk();
        $this->token($first)->postJson('/api/logout')->assertOk();
        $second = $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()->json('data.token');

        $this->token($second)->getJson('/api/account/pin')->assertOk()
            ->assertJsonPath('data.configured', true)->assertJsonPath('data.verified', false);
        $this->token($second)->getJson('/api/transactions')->assertStatus(423)
            ->assertJsonPath('errors.code.0', 'pin_required');
        $this->token($second)->postJson('/api/account/pin/verify', ['pin' => '482916'])
            ->assertOk()->assertJsonPath('data.accepted', true);
        $this->token($second)->getJson('/api/transactions')->assertOk();
    }

    public function test_existing_pin_cannot_be_overwritten_without_correct_old_pin(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('HP')->plainTextToken;
        $this->token($token)->putJson('/api/account/pin', ['pin' => '482916'])->assertOk();

        $this->token($token)->putJson('/api/account/pin', ['pin' => '913827'])->assertConflict();
        $this->token($token)->putJson('/api/account/pin', ['pin' => '913827', 'current_pin' => '000000'])
            ->assertUnprocessable()->assertJsonPath('data.accepted', false);

        $this->assertTrue(Hash::driver('argon2id')->check('482916', $user->fresh()->pin_hash));
        $this->assertSame(1, $user->fresh()->pin_attempts);
    }

    public function test_wrong_attempts_and_cooldown_survive_login_and_apply_to_other_devices(): void
    {
        $this->freezeTime();
        $user = User::factory()->create();
        $first = $user->createToken('HP 1')->plainTextToken;
        $this->token($first)->putJson('/api/account/pin', ['pin' => '482916'])->assertOk();
        $second = $user->createToken('HP 2')->plainTextToken;
        for ($attempt = 0; $attempt < 4; $attempt++) {
            $this->token($first)->postJson('/api/account/pin/verify', ['pin' => '000000'])->assertUnprocessable();
        }
        $this->token($second)->postJson('/api/account/pin/verify', ['pin' => '000000'])
            ->assertTooManyRequests()->assertJsonPath('data.retry_after', 60)->assertHeader('Retry-After', '60');
        $this->token($second)->postJson('/api/account/pin/verify', ['pin' => '482916'])->assertTooManyRequests();
        $third = $user->createToken('Instal ulang')->plainTextToken;
        $this->token($third)->getJson('/api/account/pin')->assertOk()->assertJsonPath('data.retry_after', 60);
        $this->travel(60)->seconds();
        for ($attempt = 0; $attempt < 4; $attempt++) {
            $this->token($third)->postJson('/api/account/pin/verify', ['pin' => '000000'])->assertUnprocessable();
        }
        $this->token($third)->postJson('/api/account/pin/verify', ['pin' => '000000'])
            ->assertTooManyRequests()->assertJsonPath('data.retry_after', 120);
        $this->travel(120)->seconds();
        $this->token($third)->postJson('/api/account/pin/verify', ['pin' => '482916'])->assertOk();

        $this->assertSame(0, $user->fresh()->pin_attempts);
        $this->assertNull($user->fresh()->pin_blocked_until);
    }

    public function test_pin_change_invalidates_old_pin_and_other_device_grants(): void
    {
        $user = User::factory()->create();
        $first = $user->createToken('HP 1')->plainTextToken;
        $second = $user->createToken('HP 2')->plainTextToken;
        $this->token($first)->putJson('/api/account/pin', ['pin' => '482916'])->assertOk();
        $this->token($second)->postJson('/api/account/pin/verify', ['pin' => '482916'])->assertOk();

        $this->token($first)->putJson('/api/account/pin', ['pin' => '913827', 'current_pin' => '482916'])
            ->assertOk()->assertJsonPath('data.version', 2);
        $this->token($second)->getJson('/api/transactions')->assertStatus(423);
        $this->token($second)->postJson('/api/account/pin/verify', ['pin' => '482916'])->assertUnprocessable();
        $this->token($second)->postJson('/api/account/pin/verify', ['pin' => '913827'])->assertOk();
        $this->token($second)->getJson('/api/transactions')->assertOk();
        $this->token($first)->getJson('/api/transactions')->assertOk();
    }

    public function test_reset_requires_fresh_login_and_expires_after_five_minutes(): void
    {
        $this->freezeTime();
        $user = User::factory()->create();
        $old = $user->createToken('Sesi tersimpan')->plainTextToken;
        $this->token($old)->putJson('/api/account/pin', ['pin' => '482916'])->assertOk();
        $this->travel(301)->seconds();

        $this->token($old)->postJson('/api/account/pin/reset', ['pin' => '913827'])->assertForbidden();
        $this->assertTrue(Hash::driver('argon2id')->check('482916', $user->fresh()->pin_hash));
        $fresh = $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()->json('data.token');
        $this->token($fresh)->getJson('/api/account/pin')->assertOk()
            ->assertJsonPath('data.reset_available', true)->assertJsonPath('data.verified', false);
        $this->token($fresh)->postJson('/api/account/pin/reset', ['pin' => '913827'])->assertOk()
            ->assertJsonPath('data.reset_available', false)->assertJsonPath('data.verified', true);
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->token($old)->getJson('/api/user')->assertUnauthorized();
        $this->token($fresh)->postJson('/api/account/pin/reset', ['pin' => '111111'])->assertForbidden();
        $this->assertTrue(Hash::driver('argon2id')->check('913827', $user->fresh()->pin_hash));
    }

    public function test_accounts_have_separate_pins_and_attempt_counters(): void
    {
        $first = User::factory()->create()->createToken('HP')->plainTextToken;
        $second = User::factory()->create()->createToken('HP')->plainTextToken;
        $this->token($first)->putJson('/api/account/pin', ['pin' => '482916'])->assertOk();
        $this->token($second)->getJson('/api/account/pin')->assertOk()->assertJsonPath('data.configured', false);
        $this->token($second)->putJson('/api/account/pin', ['pin' => '913827'])->assertOk();

        $this->token($second)->postJson('/api/account/pin/verify', ['pin' => '482916'])->assertUnprocessable();
        $this->token($first)->postJson('/api/account/pin/verify', ['pin' => '482916'])->assertOk();
    }

    #[TestWith(['12345'])]
    #[TestWith(['1234567'])]
    #[TestWith(['12x456'])]
    #[TestWith([' 123456'])]
    #[TestWith(["123456\n"])]
    #[TestWith([123456])]
    public function test_invalid_pin_returns_422_and_does_not_create_a_pin(mixed $pin): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('HP')->plainTextToken;

        $this->token($token)->putJson('/api/account/pin', ['pin' => $pin])
            ->assertUnprocessable()->assertJsonValidationErrors('pin');

        $this->assertNull($user->fresh()->pin_hash);
    }

    public function test_verifying_before_setup_returns_409(): void
    {
        $token = User::factory()->create()->createToken('HP')->plainTextToken;

        $this->token($token)->postJson('/api/account/pin/verify', ['pin' => '482916'])->assertConflict();
    }
}
