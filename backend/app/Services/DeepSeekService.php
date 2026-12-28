<?php

namespace App\Services;

use App\Exceptions\AiServiceException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Cadangan saat kuota Gemini habis. Menerima dan mengembalikan format konten Gemini
 * supaya AiChatService dan ReceiptService tidak perlu tahu penyedia mana yang menjawab.
 */
class DeepSeekService
{
    public function configured(): bool
    {
        $key = config('services.deepseek.key');

        return is_string($key) && trim($key) !== '';
    }

    /** @param list<array<string, mixed>> $contents
     * @param  list<array<string, mixed>>  $tools
     * @return array<string, mixed>
     */
    public function generate(array $contents, string $instruction, array $tools = [], ?array $schema = null): array
    {
        if ($schema !== null) {
            $instruction .= ' Balas hanya satu objek json sesuai JSON Schema ini: '.json_encode($this->jsonSchema($schema));
        }

        try {
            $response = Http::withToken(config('services.deepseek.key'))
                ->acceptJson()->asJson()
                ->connectTimeout(config('services.deepseek.connect_timeout'))
                ->timeout(config('services.deepseek.timeout'))
                ->post('https://api.deepseek.com/chat/completions', [
                    'model' => config('services.deepseek.model'),
                    'messages' => [['role' => 'system', 'content' => $instruction], ...$this->messages($contents)],
                    'thinking' => ['type' => 'disabled'],
                    'max_tokens' => $schema === null ? 2048 : 8192,
                    'temperature' => 0.3,
                    ...($tools === [] ? [] : ['tools' => $this->tools($tools)]),
                    ...($schema === null ? [] : ['response_format' => ['type' => 'json_object']]),
                ]);
        } catch (ConnectionException) {
            Log::warning('DeepSeek API connection failed.', ['model' => config('services.deepseek.model')]);

            throw new AiServiceException('Backend tidak dapat terhubung ke layanan AI cadangan. Coba lagi sebentar.', 504);
        }

        if (! $response->successful()) {
            Log::warning('DeepSeek API rejected a request.', [
                'http_status' => $response->status(),
                'provider_message' => $response->json('error.message'),
            ]);

            throw new AiServiceException;
        }

        $choice = $response->json('choices.0');
        if (! is_array($choice) || ! in_array($choice['finish_reason'] ?? '', ['stop', 'tool_calls'], true)) {
            throw new AiServiceException('AI tidak menghasilkan jawaban lengkap. Coba ubah pesan Anda.');
        }

        $parts = [];
        $text = $choice['message']['content'] ?? null;
        if (is_string($text) && trim($text) !== '') {
            $parts[] = ['text' => $text];
        }
        foreach ($choice['message']['tool_calls'] ?? [] as $call) {
            $args = json_decode($call['function']['arguments'] ?? '', false);
            if (! is_object($args)) {
                throw new AiServiceException;
            }
            $parts[] = ['functionCall' => ['id' => $call['id'], 'name' => $call['function']['name'], 'args' => (array) $args]];
        }
        if ($parts === []) {
            throw new AiServiceException('AI tidak menghasilkan jawaban lengkap. Coba ubah pesan Anda.');
        }

        return ['role' => 'model', 'parts' => $parts, 'provider' => 'deepseek'];
    }

    /** @param list<array<string, mixed>> $contents
     * @return list<array<string, mixed>>
     */
    private function messages(array $contents): array
    {
        $messages = [];
        $pendingIds = [];
        foreach ($contents as $index => $content) {
            $text = [];
            $media = [];
            $calls = [];
            foreach ($content['parts'] as $position => $part) {
                if (! empty($part['thought'])) {
                    continue;
                }
                if (isset($part['functionCall'])) {
                    $id = $part['functionCall']['id'] ?? 'call_'.$index.'_'.$position;
                    $pendingIds[] = $id;
                    $calls[] = ['id' => $id, 'type' => 'function', 'function' => [
                        'name' => $part['functionCall']['name'],
                        'arguments' => json_encode((object) ($part['functionCall']['args'] ?? [])),
                    ]];
                } elseif (isset($part['functionResponse'])) {
                    $messages[] = ['role' => 'tool', 'tool_call_id' => array_shift($pendingIds),
                        'content' => json_encode($part['functionResponse']['response'])];
                } elseif (isset($part['inlineData'])) {
                    $media[] = ['type' => 'image_url', 'image_url' => [
                        'url' => 'data:'.$part['inlineData']['mimeType'].';base64,'.$part['inlineData']['data'],
                    ]];
                } elseif (isset($part['text'])) {
                    $text[] = $part['text'];
                }
            }

            $role = ($content['role'] ?? 'user') === 'model' ? 'assistant' : 'user';
            $joined = implode("\n", $text);
            if ($calls !== []) {
                $messages[] = ['role' => $role, 'content' => $joined, 'tool_calls' => $calls];
            } elseif ($media !== []) {
                $messages[] = ['role' => $role, 'content' => [['type' => 'text', 'text' => $joined], ...$media]];
            } elseif ($text !== []) {
                $messages[] = ['role' => $role, 'content' => $joined];
            }
        }

        return $messages;
    }

    /** @param list<array<string, mixed>> $declarations
     * @return list<array<string, mixed>>
     */
    private function tools(array $declarations): array
    {
        return array_map(fn (array $tool): array => ['type' => 'function', 'function' => [
            'name' => $tool['name'],
            'description' => $tool['description'],
            'parameters' => isset($tool['parameters'])
                ? $this->jsonSchema($tool['parameters'])
                : ['type' => 'object', 'properties' => (object) []],
        ]], $declarations);
    }

    /**
     * Skema Gemini memakai tipe huruf besar dan `nullable`; JSON Schema tidak.
     *
     * @param  array<string, mixed>  $schema
     * @return array<string, mixed>
     */
    private function jsonSchema(array $schema): array
    {
        $schema['type'] = strtolower($schema['type']);
        if ($schema['nullable'] ?? false) {
            $schema['type'] = [$schema['type'], 'null'];
        }
        unset($schema['nullable']);
        if (isset($schema['items'])) {
            $schema['items'] = $this->jsonSchema($schema['items']);
        }
        if (isset($schema['properties'])) {
            $schema['properties'] = array_map($this->jsonSchema(...), $schema['properties']);
        }

        return $schema;
    }
}
