<?php

namespace App\Services;

use App\Exceptions\AiServiceException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GeminiService
{
    public function __construct(private DeepSeekService $deepSeek) {}

    /** @param list<array<string, mixed>> $contents
     * @param  list<array<string, mixed>>  $tools
     * @return array<string, mixed>
     */
    public function generate(array $contents, string $instruction, array $tools = [], ?array $schema = null): array
    {
        // Percakapan tool yang dimulai DeepSeek harus diselesaikan DeepSeek: Gemini menolak
        // functionCall tanpa thoughtSignature miliknya.
        if (collect($contents)->contains(fn (array $content): bool => ($content['provider'] ?? null) === 'deepseek')) {
            return $this->deepSeek->generate($contents, $instruction, $tools, $schema);
        }

        $key = config('services.gemini.key');
        if (! is_string($key) || trim($key) === '') {
            throw new AiServiceException('AI belum dikonfigurasi. Isi GEMINI_API_KEY di backend.', 503);
        }

        try {
            $response = Http::withHeaders(['x-goog-api-key' => $key])
                ->acceptJson()->asJson()
                ->connectTimeout(config('services.gemini.connect_timeout'))
                ->timeout(config('services.gemini.timeout'))
                ->post('https://generativelanguage.googleapis.com/v1beta/models/'.rawurlencode(config('services.gemini.model')).':generateContent', [
                    'systemInstruction' => ['parts' => [['text' => $instruction]]],
                    'contents' => $contents,
                    ...($tools === [] ? [] : ['tools' => [['functionDeclarations' => $tools]]]),
                    'generationConfig' => ['maxOutputTokens' => $schema === null ? 2048 : 8192, 'temperature' => 0.3,
                        ...($schema === null ? [] : ['responseMimeType' => 'application/json', 'responseSchema' => $schema])],
                ]);
        } catch (ConnectionException $exception) {
            $errno = preg_match('/\bcURL error (\d+):/', $exception->getMessage(), $matches) === 1
                ? (int) $matches[1] : null;

            Log::warning('Gemini API connection failed.', [
                'model' => config('services.gemini.model'),
                'curl_errno' => $errno,
                'connect_timeout' => config('services.gemini.connect_timeout'),
                'timeout' => config('services.gemini.timeout'),
            ]);

            throw new AiServiceException($errno === 28
                ? 'AI belum merespons dalam batas waktu. Coba kirim pesan lagi.'
                : 'Backend tidak dapat terhubung ke layanan AI. Coba lagi sebentar.', 504);
        }

        if ($response->status() === 429) {
            $details = $response->json('error.details', []);
            $details = is_array($details) ? $details : [];

            Log::warning('Gemini API rate limit reached.', [
                'http_status' => 429,
                'provider_status' => $response->json('error.status'),
                'quota_ids' => collect($details)
                    ->filter(fn ($detail): bool => is_array($detail))
                    ->flatMap(fn (array $detail): array => $detail['violations'] ?? [])
                    ->pluck('quotaId')->filter()->values()->all(),
                'retry_delay' => collect($details)
                    ->first(fn ($detail): bool => is_array($detail) && isset($detail['retryDelay']))['retryDelay'] ?? null,
            ]);

            if ($this->deepSeek->configured()) {
                return $this->deepSeek->generate($contents, $instruction, $tools, $schema);
            }

            throw new AiServiceException($this->rateLimitMessage($details), 503);
        }
        if (! $response->successful()) {
            Log::warning('Gemini API rejected a request.', [
                'http_status' => $response->status(),
                'provider_status' => $response->json('error.status'),
                'provider_message' => $response->json('error.message'),
            ]);
            throw new AiServiceException;
        }
        $candidate = $response->json('candidates.0');
        if (! is_array($candidate) || ($candidate['finishReason'] ?? '') !== 'STOP'
            || ! is_array($candidate['content']['parts'] ?? null)
            || empty($candidate['content']['parts'])) {
            throw new AiServiceException('AI tidak menghasilkan jawaban lengkap. Coba ubah pesan Anda.');
        }

        $content = $candidate['content'];
        $content['parts'] = array_map(function (array $part): array {
            if (isset($part['functionCall']) && ($part['functionCall']['args'] ?? null) === []) {
                $part['functionCall']['args'] = (object) [];
            }

            return $part;
        }, $content['parts']);

        return $content;
    }

    /** @param list<mixed> $details */
    private function rateLimitMessage(array $details): string
    {
        $quotaIds = collect($details)
            ->filter(fn ($detail): bool => is_array($detail))
            ->flatMap(fn (array $detail): array => $detail['violations'] ?? [])
            ->pluck('quotaId')->filter(fn ($quotaId): bool => is_string($quotaId));
        $retryDelay = collect($details)
            ->first(fn ($detail): bool => is_array($detail) && isset($detail['retryDelay']))['retryDelay'] ?? null;
        $wait = is_string($retryDelay) ? ' Tunggu sekitar '.$retryDelay.' lalu coba lagi.' : ' Tunggu sekitar satu menit lalu coba lagi.';

        if ($quotaIds->contains(fn (string $quotaId): bool => str_contains(strtolower($quotaId), 'perday'))) {
            return 'Kuota AI harian untuk project ini sudah habis. Coba lagi setelah kuota harian direset.';
        }

        return 'Batas penggunaan AI per menit tercapai.'.$wait;
    }
}
