<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\StoreProfilePhotoRequest;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class ProfilePhotoController extends Controller
{
    public function show(string $filename): BinaryFileResponse
    {
        $disk = Storage::disk('public');
        $path = 'avatars/'.$filename;
        abort_unless($disk->exists($path), 404);

        return response()->file($disk->path($path), [
            'Cache-Control' => 'public, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function store(StoreProfilePhotoRequest $request): JsonResponse
    {
        $path = $request->file('photo')->store('avatars', 'public');

        if ($path === false) {
            return ApiResponse::error('Foto belum dapat disimpan. Coba lagi.', 500);
        }

        try {
            $oldPath = DB::transaction(function () use ($request, $path): ?string {
                $user = $request->user()->newQuery()->lockForUpdate()->findOrFail($request->user()->id);
                $oldPath = $user->avatar_path;
                $user->avatar_path = $path;
                $user->save();

                return $oldPath;
            });
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($path);
            throw $exception;
        }

        if ($oldPath !== null) {
            Storage::disk('public')->delete($oldPath);
        }

        return ApiResponse::success($request->user()->refresh(), 'Foto profil diperbarui.');
    }

    public function destroy(Request $request): JsonResponse
    {
        $oldPath = DB::transaction(function () use ($request): ?string {
            $user = $request->user()->newQuery()->lockForUpdate()->findOrFail($request->user()->id);
            $oldPath = $user->avatar_path;
            $user->avatar_path = null;
            $user->save();

            return $oldPath;
        });

        if ($oldPath !== null) {
            Storage::disk('public')->delete($oldPath);
        }

        return ApiResponse::success($request->user()->refresh(), 'Foto profil dihapus.');
    }
}
