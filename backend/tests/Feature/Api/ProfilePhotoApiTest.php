<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfilePhotoApiTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_photo_changes_require_authentication_and_return_401(): void
    {
        $this->postJson('/api/profile/photo')->assertUnauthorized();
        $this->deleteJson('/api/profile/photo')->assertUnauthorized();
    }

    public function test_upload_saves_photo_for_authenticated_user_only(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();
        $other = User::factory()->create();

        $response = $this->actingAs($user)->postJson('/api/profile/photo', [
            'photo' => UploadedFile::fake()->image('portrait.jpg', 600, 600),
            'user_id' => $other->id,
        ]);

        $response->assertOk()->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('message', 'Foto profil diperbarui.')
            ->assertJsonMissingPath('data.avatar_path');
        $path = $user->refresh()->avatar_path;
        Storage::disk('public')->assertExists($path);
        $this->assertDatabaseHas('users', ['id' => $user->id, 'avatar_path' => $path]);
        $this->assertNull($other->refresh()->avatar_path);
        $response->assertJsonPath('data.avatar_url', rtrim(config('app.url'), '/').'/api/profile/photos/'.basename($path));
        $this->getJson('/api/user')->assertJsonPath('data.avatar_url', rtrim(config('app.url'), '/').'/api/profile/photos/'.basename($path));
    }

    public function test_replacing_photo_deletes_old_file(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('avatars/previous.jpg', 'previous');
        $user = User::factory()->create(['avatar_path' => 'avatars/previous.jpg']);

        $this->actingAs($user)->postJson('/api/profile/photo', [
            'photo' => UploadedFile::fake()->image('replacement.png'),
        ])->assertOk();

        Storage::disk('public')->assertMissing('avatars/previous.jpg');
        Storage::disk('public')->assertExists($user->refresh()->avatar_path);
    }

    public function test_photo_is_served_without_authentication_or_a_public_storage_link(): void
    {
        Storage::fake('public');
        $photo = UploadedFile::fake()->image('portrait.jpg', 80, 80);
        Storage::disk('public')->putFileAs('avatars', $photo, 'portrait.jpg');
        $this->app->usePublicPath(storage_path('framework/testing/no-public-link'));

        $response = $this->get('/api/profile/photos/portrait.jpg');

        $response->assertOk()->assertHeader('Content-Type', 'image/jpeg')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertSame(file_get_contents($photo->getPathname()), file_get_contents($response->baseResponse->getFile()->getPathname()));
    }

    public function test_avatar_url_uses_the_configured_https_origin_behind_a_proxy(): void
    {
        config(['app.url' => 'https://api.example.test']);
        $user = User::factory()->create(['avatar_path' => 'avatars/portrait.jpg']);

        $this->actingAs($user)->getJson('/api/user')
            ->assertOk()->assertJsonPath('data.avatar_url', 'https://api.example.test/api/profile/photos/portrait.jpg');
    }

    public function test_missing_photo_returns_404(): void
    {
        Storage::fake('public');

        $this->getJson('/api/profile/photos/missing.jpg')->assertNotFound();
    }

    public function test_photo_route_cannot_serve_files_outside_avatars_or_executable_files(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('private.jpg', 'private content');
        Storage::disk('public')->put('avatars/script.php', '<?php echo "bad";');

        $this->getJson('/api/profile/photos/..%2Fprivate.jpg')->assertNotFound();
        $this->getJson('/api/profile/photos/script.php')->assertNotFound();
    }

    public function test_deleting_photo_removes_file_and_returns_null_avatar(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('avatars/previous.jpg', 'previous');
        $user = User::factory()->create(['avatar_path' => 'avatars/previous.jpg']);

        $this->actingAs($user)->deleteJson('/api/profile/photo')
            ->assertOk()->assertJsonPath('data.avatar_url', null);

        $this->assertDatabaseHas('users', ['id' => $user->id, 'avatar_path' => null]);
        Storage::disk('public')->assertMissing('avatars/previous.jpg');
    }

    public function test_missing_photo_returns_422_with_actionable_message(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/profile/photo')
            ->assertUnprocessable()->assertJsonPath('errors.photo.0', 'Pilih foto profil terlebih dahulu.');

        $this->assertNull($user->refresh()->avatar_path);
    }

    public function test_photo_above_2_mb_returns_422_and_preserves_previous_photo(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('avatars/previous.jpg', 'previous');
        $user = User::factory()->create(['avatar_path' => 'avatars/previous.jpg']);

        $this->actingAs($user)->postJson('/api/profile/photo', [
            'photo' => UploadedFile::fake()->image('large.jpg')->size(2049),
        ])->assertUnprocessable()->assertJsonPath('errors.photo.0', 'Ukuran foto maksimal 2 MB setelah kompresi.');

        $this->assertSame('avatars/previous.jpg', $user->refresh()->avatar_path);
        Storage::disk('public')->assertExists('avatars/previous.jpg');
        $this->assertCount(1, Storage::disk('public')->allFiles('avatars'));
    }

    public function test_photo_at_2_mb_limit_is_accepted(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/profile/photo', [
            'photo' => UploadedFile::fake()->image('limit.jpg')->size(2048),
        ])->assertOk();

        Storage::disk('public')->assertExists($user->refresh()->avatar_path);
    }

    public function test_executable_disguised_as_jpg_returns_422(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();
        $content = UploadedFile::fake()->createWithContent('portrait.jpg', '<?php echo "bad";');
        $spoofed = new UploadedFile($content->getPathname(), 'portrait.jpg', 'image/jpeg', null, true);

        $this->actingAs($user)->postJson('/api/profile/photo', [
            'photo' => $spoofed,
        ])->assertUnprocessable()->assertJsonPath('errors.photo.0', 'File harus berupa foto.');

        $this->assertNull($user->refresh()->avatar_path);
        Storage::disk('public')->assertDirectoryEmpty('avatars');
    }

    public function test_svg_returns_422_without_storing_active_content(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/profile/photo', [
            'photo' => UploadedFile::fake()->createWithContent('portrait.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
        ])->assertUnprocessable()->assertJsonValidationErrors('photo');

        Storage::disk('public')->assertDirectoryEmpty('avatars');
    }

    public function test_extreme_dimensions_return_422(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/profile/photo', [
            'photo' => UploadedFile::fake()->image('wide.jpg', 8193, 1),
        ])->assertUnprocessable()->assertJsonPath('errors.photo.0', 'Dimensi foto maksimal 8192 piksel.');

        Storage::disk('public')->assertDirectoryEmpty('avatars');
    }
}
