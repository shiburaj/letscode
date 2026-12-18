<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class Judge0Service
{
    public const STATUS_IN_QUEUE = 1;
    public const STATUS_PROCESSING = 2;
    public const STATUS_ACCEPTED = 3;
    public const STATUS_WRONG_ANSWER = 4;
    public const STATUS_TIME_LIMIT_EXCEEDED = 5;
    public const STATUS_COMPILATION_ERROR = 6;

    protected function client(): PendingRequest
    {
        return Http::baseUrl(config('judge0.url'))
            ->timeout((int) config('judge0.timeout', 15))
            ->acceptJson();
    }

    /**
     * @return array<int, array{id: int, name: string}>
     */
    public function getLanguages(): array
    {
        $response = $this->client()->get('/languages');
        $response->throw();

        return $response->json() ?? [];
    }

    /**
     * @return array<string, mixed>
     */
    public function getAbout(): array
    {
        $response = $this->client()->get('/about');
        $response->throw();

        return $response->json() ?? [];
    }

    /**
     * Submit a batch of test runs to Judge0 using base64 encoding.
     *
     * @param  array<int, array{
     *   source_code: string,
     *   language_id: int,
     *   stdin?: ?string,
     *   expected_output?: ?string,
     *   cpu_time_limit?: float,
     *   memory_limit?: int
     * }>  $items
     * @return array<int, string> Ordered list of Judge0 tokens
     */
    public function createBatchSubmissions(array $items): array
    {
        if ($items === []) {
            return [];
        }

        $maxBatchSize = max(1, (int) config('judge0.max_batch_size', 20));
        $tokens = [];

        foreach (array_chunk($items, $maxBatchSize) as $chunk) {
            $submissions = array_map(function (array $item): array {
                $payload = [
                    'source_code' => base64_encode($item['source_code']),
                    'language_id' => (int) $item['language_id'],
                    'stdin' => base64_encode($item['stdin'] ?? ''),
                ];

                if (array_key_exists('expected_output', $item) && $item['expected_output'] !== null) {
                    $payload['expected_output'] = base64_encode($item['expected_output']);
                }

                if (isset($item['cpu_time_limit'])) {
                    $payload['cpu_time_limit'] = (float) $item['cpu_time_limit'];
                }

                if (isset($item['memory_limit'])) {
                    $payload['memory_limit'] = (int) $item['memory_limit'];
                }

                return $payload;
            }, $chunk);

            $response = $this->client()->post('/submissions/batch?base64_encoded=true', [
                'submissions' => $submissions,
            ]);
            $response->throw();

            $rows = $response->json();
            if (! is_array($rows)) {
                throw new RuntimeException('Unexpected response from Judge0 batch submission endpoint.');
            }

            foreach ($rows as $row) {
                if (empty($row['token'])) {
                    throw new RuntimeException('Judge0 did not return a submission token: '.json_encode($row));
                }
                $tokens[] = (string) $row['token'];
            }
        }

        return $tokens;
    }

    /**
     * Fetch batch results from Judge0 keyed by token.
     *
     * @param  array<int, string>  $tokens
     * @return array<string, array<string, mixed>>
     */
    public function getBatchSubmissions(array $tokens): array
    {
        if ($tokens === []) {
            return [];
        }

        $maxBatchSize = max(1, (int) config('judge0.max_batch_size', 20));
        $resultsByToken = [];
        $fields = 'token,stdout,stderr,compile_output,message,time,memory,status';

        foreach (array_chunk($tokens, $maxBatchSize) as $chunk) {
            $response = $this->client()->get('/submissions/batch', [
                'tokens' => implode(',', $chunk),
                'base64_encoded' => 'true',
                'fields' => $fields,
            ]);
            $response->throw();

            $data = $response->json();
            $rows = $data['submissions'] ?? $data ?? [];

            foreach ($rows as $row) {
                if (! is_array($row) || empty($row['token'])) {
                    continue;
                }

                $token = (string) $row['token'];
                $resultsByToken[$token] = [
                    'token' => $token,
                    'status_id' => isset($row['status']['id']) ? (int) $row['status']['id'] : null,
                    'status_description' => $row['status']['description'] ?? null,
                    'stdout' => $this->decodeBase64($row['stdout'] ?? null),
                    'stderr' => $this->decodeBase64($row['stderr'] ?? null),
                    'compile_output' => $this->decodeBase64($row['compile_output'] ?? null),
                    'message' => $this->decodeBase64($row['message'] ?? null),
                    'time_sec' => isset($row['time']) ? (float) $row['time'] : null,
                    'memory_kb' => isset($row['memory']) ? (int) $row['memory'] : null,
                ];
            }
        }

        return $resultsByToken;
    }

    public function isPendingStatus(?int $statusId): bool
    {
        return $statusId === null
            || $statusId === self::STATUS_IN_QUEUE
            || $statusId === self::STATUS_PROCESSING;
    }

    protected function decodeBase64(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return $value;
        }

        $decoded = base64_decode($value, true);

        return $decoded === false ? $value : $decoded;
    }
}
