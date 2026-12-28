<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class GoogleAuthenticationTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.google.client_id' => 'test-client',
            'services.google.client_secret' => 'test-secret',
            'services.google.redirect_uri' => 'https://api.example.com/api/auth/google/callback',
            'services.google.web_redirect' => 'https://app.example.com/google-callback',
        ]);
        Http::preventStrayRequests();
    }

    public function test_google_signup_creates_categories_and_issues_a_single_use_session(): void
    {
        $this->fakeGoogle();
        $flow = $this->startFlow();
        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'code' => 'google-code']))
            ->assertRedirect('personal-assistant://google-callback');

        $response = $this->postJson('/api/auth/google/exchange', ['secret' => $flow['secret']]);

        $response->assertOk()->assertJsonPath('data.user.email', 'budi@gmail.com')
            ->assertJsonMissingPath('data.user.google_id')->assertJsonMissingPath('data.user.password');
        $this->assertDatabaseHas('users', ['google_id' => 'google-subject', 'email' => 'budi@gmail.com']);
        $this->assertDatabaseCount('categories', 13);
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->withToken($response->json('data.token'))->getJson('/api/user')->assertOk();
        $this->postJson('/api/auth/google/exchange', ['secret' => $flow['secret']])->assertUnprocessable();
        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'code' => 'google-code']))
            ->assertUnprocessable();
        $this->assertDatabaseCount('personal_access_tokens', 1);
        Http::assertSentCount(2);
        Http::assertSent(function (Request $request) use ($flow): bool {
            return $request->url() === 'https://oauth2.googleapis.com/token'
                && $request['client_id'] === 'test-client'
                && $request['redirect_uri'] === 'https://api.example.com/api/auth/google/callback'
                && rtrim(strtr(base64_encode(hash('sha256', $request['code_verifier'], true)), '+/', '-_'), '=') === $flow['challenge'];
        });
    }

    public function test_returning_google_user_keeps_existing_data_even_if_google_email_changes(): void
    {
        $user = User::factory()->create(['email' => 'old@gmail.com', 'google_id' => 'google-subject']);
        $this->fakeGoogle();
        $flow = $this->startFlow();
        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'code' => 'code']));

        $this->postJson('/api/auth/google/exchange', ['secret' => $flow['secret']])
            ->assertOk()->assertJsonPath('data.user.id', $user->id)->assertJsonPath('data.user.email', 'old@gmail.com');

        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('categories', 0);
        Http::assertSentCount(2);
    }

    public function test_existing_password_account_is_not_linked_by_email_and_returns_409(): void
    {
        User::factory()->unverified()->create(['email' => 'budi@gmail.com']);
        $this->fakeGoogle();
        $flow = $this->startFlow();
        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'code' => 'code']));

        $this->postJson('/api/auth/google/exchange', ['secret' => $flow['secret']])->assertConflict()
            ->assertJsonPath('message', 'Email ini sudah terdaftar. Silakan masuk menggunakan password akun lama.');

        $this->assertDatabaseHas('users', ['email' => 'budi@gmail.com', 'google_id' => null]);
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('personal_access_tokens', 0);
        Http::assertSentCount(2);
    }

    #[TestWith(['unverified'])]
    #[TestWith(['missing_subject'])]
    #[TestWith(['token_error'])]
    #[TestWith(['connection_error'])]
    #[TestWith(['profile_error'])]
    public function test_invalid_google_responses_do_not_create_an_account_and_return_422(string $failure): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => match ($failure) {
                'token_error' => Http::response(['error' => 'invalid_grant'], 400),
                'connection_error' => Http::failedConnection(),
                default => Http::response(['access_token' => 'google-access']),
            },
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => $failure === 'missing_subject' ? null : 'google-subject',
                'email' => 'budi@gmail.com',
                'email_verified' => $failure !== 'unverified',
            ], $failure === 'profile_error' ? 503 : 200),
        ]);
        $flow = $this->startFlow();
        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'code' => 'code']))
            ->assertRedirect('personal-assistant://google-callback');

        $this->postJson('/api/auth/google/exchange', ['secret' => $flow['secret']])->assertUnprocessable()
            ->assertJsonPath('message', 'Google belum dapat memverifikasi akun. Silakan coba lagi.');

        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('personal_access_tokens', 0);
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://oauth2.googleapis.com/token');
    }

    public function test_cancellation_returns_to_web_app_without_authentication(): void
    {
        $flow = $this->startFlow('web');

        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'error' => 'access_denied']))
            ->assertRedirect('https://app.example.com/google-callback');
        $this->postJson('/api/auth/google/exchange', ['secret' => $flow['secret']])->assertUnprocessable();

        $this->assertDatabaseCount('users', 0);
        Http::assertNothingSent();
    }

    public function test_expired_state_returns_422_without_contacting_google(): void
    {
        $flow = $this->startFlow();
        $this->travel(6)->minutes();

        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'code' => 'code']))
            ->assertUnprocessable();

        Http::assertNothingSent();
    }

    public function test_wrong_exchange_secret_cannot_consume_valid_login(): void
    {
        $this->fakeGoogle();
        $flow = $this->startFlow();
        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'code' => 'code']));

        $this->postJson('/api/auth/google/exchange', ['secret' => str_repeat('x', 64)])->assertUnprocessable();
        $this->postJson('/api/auth/google/exchange', ['secret' => $flow['secret']])->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 1);
        Http::assertSentCount(2);
    }

    public function test_forged_state_is_rejected_without_contacting_google(): void
    {
        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => str_repeat('x', 64), 'code' => 'code']))
            ->assertUnprocessable();

        $this->assertDatabaseCount('personal_access_tokens', 0);
        Http::assertNothingSent();
    }

    public function test_completed_login_expires_without_issuing_a_token(): void
    {
        $this->fakeGoogle();
        $flow = $this->startFlow();
        $this->getJson('/api/auth/google/callback?'.http_build_query(['state' => $flow['state'], 'code' => 'code']));
        $this->travel(2)->minutes();

        $this->postJson('/api/auth/google/exchange', ['secret' => $flow['secret']])->assertUnprocessable();

        $this->assertDatabaseCount('personal_access_tokens', 0);
        Http::assertSentCount(2);
    }

    public function test_missing_configuration_returns_503_and_invalid_input_returns_422(): void
    {
        $this->postJson('/api/auth/google/start', ['platform' => 'https://evil.example'])->assertUnprocessable();
        $this->postJson('/api/auth/google/exchange', [])->assertUnprocessable()->assertJsonValidationErrors(['secret']);
        $this->getJson('/api/auth/google/callback')->assertUnprocessable()->assertJsonValidationErrors(['state']);
        config(['services.google.client_secret' => null]);

        $this->postJson('/api/auth/google/start', ['platform' => 'mobile'])->assertServiceUnavailable();

        Http::assertNothingSent();
    }

    /** @return array{secret: string, state: string, challenge: string} */
    private function startFlow(string $platform = 'mobile'): array
    {
        $response = $this->postJson('/api/auth/google/start', ['platform' => $platform, 'redirect_uri' => 'https://evil.example'])
            ->assertOk()->assertHeader('Cache-Control', 'no-store, private');
        parse_str(parse_url($response->json('data.authorization_url'), PHP_URL_QUERY), $query);

        return ['secret' => $response->json('data.secret'), 'state' => $query['state'], 'challenge' => $query['code_challenge']];
    }

    private function fakeGoogle(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'google-access']),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => 'google-subject', 'email' => 'BUDI@gmail.com', 'email_verified' => true, 'name' => 'Budi',
            ]),
        ]);

    }
}
