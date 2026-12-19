<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Admin controller for viewing and updating public site settings.
 */
class AdminSettingController extends Controller
{
    /**
     * List all site settings as a key-value map.
     */
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => SiteSetting::query()->orderBy('key')->pluck('value', 'key'),
        ]);
    }

    /**
     * Bulk update site settings.
     */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array', 'min:1'],
            'settings.*' => ['nullable', 'string', 'max:5000'],
        ], [
            'settings.required' => 'Data pengaturan (settings) wajib diisi.',
            'settings.array' => 'Format pengaturan harus berupa objek key-value.',
            'settings.*.max' => 'Nilai pengaturan maksimal 5000 karakter.',
        ]);

        foreach ($validated['settings'] as $key => $value) {
            $cleanKey = trim((string) $key);
            if ($cleanKey === '') {
                continue;
            }

            SiteSetting::updateOrCreate(
                ['key' => $cleanKey],
                ['value' => $value]
            );
        }

        return response()->json([
            'message' => 'Pengaturan situs berhasil disimpan.',
            'data' => SiteSetting::query()->orderBy('key')->pluck('value', 'key'),
        ]);
    }
}
