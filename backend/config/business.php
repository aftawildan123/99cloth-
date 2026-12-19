<?php

return [
    'min_deposit_percent' => (int) env('MIN_DEPOSIT_PERCENT', 50),

    'admin' => [
        'name' => env('ADMIN_NAME', 'Admin 99 Cloth'),
        'email' => env('ADMIN_EMAIL', 'admin@99cloth.local'),
        'password' => env('ADMIN_PASSWORD', ''),
    ],
];
