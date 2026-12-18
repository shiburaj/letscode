<?php

return [
    'url' => rtrim((string) env('JUDGE0_URL', 'http://172.16.3.21:2358'), '/'),
    'timeout' => (int) env('JUDGE0_TIMEOUT', 15),
    'max_batch_size' => (int) env('JUDGE0_MAX_BATCH_SIZE', 20),
    'poll_interval_ms' => (int) env('JUDGE0_POLL_INTERVAL_MS', 500),
    'max_poll_attempts' => (int) env('JUDGE0_MAX_POLL_ATTEMPTS', 60),
];
