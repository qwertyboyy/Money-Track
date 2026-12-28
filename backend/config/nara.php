<?php

return [
    'monetization_enabled' => (bool) env('NARA_MONETIZATION_ENABLED', true),
    'ai_purchase_required' => (bool) env('NARA_AI_PURCHASE_REQUIRED', true),
    'weekly_free_credits' => 5,
    'timezone' => env('AI_TIMEZONE', 'Asia/Jakarta'),
    'ads' => [
        'enabled' => (bool) env('NARA_ADS_ENABLED', false),
        'reward_credits' => 1,
        'rewarded_units' => array_values(array_filter(explode(',', (string) env('ADMOB_REWARDED_UNIT_IDS', '')))),
    ],
    'google_play' => [
        'package' => env('GOOGLE_PLAY_PACKAGE', 'com.nara.personalassistant'),
        'products' => array_values(array_filter(explode(',', (string) env('GOOGLE_PLAY_PRO_PRODUCT_IDS', '')))),
        'service_account_file' => env('GOOGLE_PLAY_SERVICE_ACCOUNT_FILE'),
    ],
    'transaction_emails' => [
        'enabled' => (bool) env('NARA_TRANSACTION_EMAILS_ENABLED', false),
        'from' => 'notif.nara@gmail.com',
    ],
];
