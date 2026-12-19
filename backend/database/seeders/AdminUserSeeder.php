<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $name = config('business.admin.name', 'Admin 99 Cloth');
        $email = config('business.admin.email');
        $password = config('business.admin.password');

        if (empty($password) && app()->environment('local', 'testing')) {
            $password = 'password123';
        }

        if (empty($email) || empty($password)) {
            return;
        }

        User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => $password,
            ]
        );
    }
}
