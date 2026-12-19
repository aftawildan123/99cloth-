<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Verifies the X-API-Key header for direct chatbot-to-Laravel API calls.
 */
class VerifyChatbotApiKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $configuredKey = (string) config('services.chatbot.api_key', '');
        $providedKey = (string) $request->header('X-API-Key', '');

        if ($configuredKey === '' || $providedKey === '' || ! hash_equals($configuredKey, $providedKey)) {
            return response()->json([
                'message' => 'API key chatbot tidak valid.',
            ], 401);
        }

        return $next($request);
    }
}
