<?php

return [
    'mailgun' => [
        'domain' => env('MAILGUN_DOMAIN'),
        'secret' => env('MAILGUN_SECRET'),
        'endpoint' => env('MAILGUN_ENDPOINT', 'api.mailgun.net'),
        'scheme' => 'https',
    ],

    'gemini' => [
        'key' => env('GEMINI_API_KEY'),
        'model' => env('GEMINI_MODEL', 'gemini-flash-lite-latest'),
    ],

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
    ],

    // Donasi + pembayaran aktivasi penulis lewat Saweria.
    // username: nama akun di saweria.co/<username> (tanpa @).
    // stream_key: dari Saweria -> Overlay, untuk verifikasi webhook.
    'saweria' => [
        'username' => env('SAWERIA_USERNAME', 'dzziikrr'),
        'stream_key' => env('SAWERIA_STREAM_KEY'),
    ],
];
