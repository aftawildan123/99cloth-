<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Chat\ChatRequest;
use App\Http\Resources\OrderResource;
use App\Models\ChatLog;
use App\Models\ChatSession;
use App\Services\ChatbotImporterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * Gateway between the frontend website and the FastAPI chatbot service.
 */
class ChatController extends Controller
{
    public function __construct(private readonly ChatbotImporterService $importer) {}

    /**
     * Create and bind a new unique chat session ID to the buyer's browser session.
     */
    public function newSession(Request $request): JsonResponse
    {
        $buyerToken = $this->resolveBuyerToken($request);
        $sessionId = 'web-'.(string) Str::uuid();

        ChatSession::create([
            'session_id' => $sessionId,
            'buyer_session_token' => $buyerToken,
        ]);

        return response()->json([
            'session_id' => $sessionId,
        ], 201);
    }

    /**
     * Return conversation history only if the buyer owns the requested session_id.
     */
    public function history(Request $request): JsonResponse
    {
        $sessionId = trim((string) $request->query('session_id', ''));
        if ($sessionId === '') {
            return response()->json(['message' => 'session_id wajib diisi.'], 422);
        }

        $buyerToken = $this->resolveBuyerToken($request);
        $chatSession = ChatSession::query()
            ->with(['order.items.product', 'order.items.material', 'order.items.sizes'])
            ->where('session_id', $sessionId)
            ->first();

        if ($chatSession === null) {
            return response()->json([
                'session_id' => $sessionId,
                'messages' => [],
                'saved_order' => null,
            ]);
        }

        if (! hash_equals($chatSession->buyer_session_token, $buyerToken)) {
            return response()->json([
                'message' => 'Akses ke sesi percakapan ini ditolak.',
            ], 403);
        }

        $logs = ChatLog::query()
            ->where('session_id', $sessionId)
            ->orderBy('id')
            ->get(['id', 'role', 'message', 'intent', 'created_at']);

        return response()->json([
            'session_id' => $sessionId,
            'messages' => $logs->map(fn (ChatLog $log): array => [
                'role' => $log->role,
                'text' => $log->message,
                'intent' => $log->intent,
            ])->values(),
            'saved_order' => $chatSession->order
                ? (new OrderResource($chatSession->order))->resolve()
                : null,
        ]);
    }

    /**
     * Forward a chat message to FastAPI POST /chat, verify buyer session ownership,
     * log the conversation, and persist any confirmed order atomically.
     */
    public function chat(ChatRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $sessionId = $validated['session_id'];
        $text = $validated['text'];

        $buyerToken = $this->resolveBuyerToken($request);
        if (! $this->authorizeOrClaimSession($sessionId, $buyerToken)) {
            return response()->json([
                'message' => 'Akses ke sesi percakapan ini ditolak.',
            ], 403);
        }

        $baseUrl = rtrim((string) config('services.chatbot.url', 'http://127.0.0.1:8001'), '/');
        $apiKey = (string) config('services.chatbot.api_key', '');
        $timeout = (int) config('services.chatbot.timeout', 30);

        try {
            $http = Http::timeout($timeout)
                ->acceptJson()
                ->asJson();

            if ($apiKey !== '') {
                $http = $http->withToken($apiKey);
            }

            $response = $http->post("{$baseUrl}/chat", [
                'session_id' => $sessionId,
                'text' => $text,
            ]);
        } catch (Throwable) {
            return response()->json([
                'message' => 'Layanan chatbot sedang tidak tersedia.',
            ], 502);
        }

        if (! $response->successful()) {
            $status = $response->status();
            $message = $status === 401 || $status === 403
                ? 'Autentikasi layanan chatbot gagal. Hubungi admin.'
                : 'Gagal menghubungi layanan chatbot.';

            return response()->json([
                'message' => $message,
                'upstream_status' => $status,
            ], 502);
        }

        $payload = $response->json();
        if (! is_array($payload)) {
            return response()->json([
                'message' => 'Respons chatbot tidak valid.',
            ], 502);
        }

        $intent = isset($payload['intent']) ? (string) $payload['intent'] : null;
        $reply = (string) ($payload['reply'] ?? '');
        $now = now();

        try {
            ChatLog::create([
                'session_id' => $sessionId,
                'role' => ChatLog::ROLE_USER,
                'message' => $text,
                'intent' => $intent,
                'created_at' => $now,
            ]);

            ChatLog::create([
                'session_id' => $sessionId,
                'role' => ChatLog::ROLE_BOT,
                'message' => $reply,
                'intent' => $intent,
                'created_at' => $now,
            ]);
        } catch (Throwable $logException) {
            Log::warning('Gagal mencatat chat_logs.', [
                'session_id' => $sessionId,
                'error' => $logException->getMessage(),
            ]);
        }

        $hasOrderSubmission = is_array($payload['order'] ?? null) && ! empty($payload['order']['order_code']);
        $hasLegacyConfirmation = ($payload['state'] ?? null) === 'selesai' && ! empty($payload['order_code']);

        if ($hasOrderSubmission || $hasLegacyConfirmation) {
            try {
                $originalCode = (string) ($payload['order']['order_code'] ?? ($payload['order_code'] ?? ''));
                $imported = $this->importer->importFromChatResponse($payload, $sessionId);
                $canonicalCode = $imported['order']->order_code;
                $payload = $this->applyCanonicalOrderCode($payload, $originalCode, $canonicalCode);
                $payload['synced_order_id'] = $imported['order']->id;
                $payload['saved_order'] = (new OrderResource($imported['order']))->resolve();
                $payload['order_created'] = $imported['created'];
            } catch (Throwable $e) {
                Log::error('Chatbot mengembalikan order tetapi penyimpanan ke database gagal.', [
                    'session_id' => $sessionId,
                    'order_code' => $payload['order']['order_code'] ?? ($payload['order_code'] ?? null),
                    'error' => $e->getMessage(),
                ]);

                return response()->json([
                    'message' => 'Pesanan sudah dikonfirmasi asisten, tetapi gagal disimpan ke sistem. Silakan coba simpan ulang.',
                    'code' => 'ORDER_PERSISTENCE_FAILED',
                    'retryable' => true,
                    'reply' => $reply,
                    'intent' => $intent,
                    'state' => $payload['state'] ?? null,
                    'draft' => $payload['draft'] ?? null,
                    'pending_order' => $payload['order'] ?? null,
                    'order_code' => $payload['order']['order_code'] ?? ($payload['order_code'] ?? null),
                    'handoff' => $payload['handoff'] ?? null,
                    'handoff_links' => $payload['handoff_links'] ?? null,
                ], 500);
            }
        }

        return response()->json($payload);
    }

    /**
     * Retry persisting an already-confirmed chatbot order payload using the exact same order_code.
     */
    public function retrySave(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'session_id' => ['required', 'string', 'max:150'],
            'order' => ['required', 'array'],
            'order.order_code' => ['required', 'string', 'max:50'],
            'order.customer_name' => ['required', 'string', 'max:150'],
            'order.customer_whatsapp' => ['nullable', 'string', 'max:30'],
            'order.deadline' => ['required', 'string', 'max:20'],
            'order.items' => ['required', 'array', 'min:1'],
            'handoff' => ['nullable', 'array'],
            'handoff_links' => ['nullable', 'array'],
        ]);

        $sessionId = $validated['session_id'];
        $buyerToken = $this->resolveBuyerToken($request);

        if (! $this->authorizeOrClaimSession($sessionId, $buyerToken)) {
            return response()->json([
                'message' => 'Akses ke sesi percakapan ini ditolak.',
            ], 403);
        }

        try {
            $originalCode = (string) ($validated['order']['order_code'] ?? '');
            $imported = $this->importer->importFromOrderSubmission(
                $validated['order'],
                null,
                $sessionId
            );
            $canonicalCode = $imported['order']->order_code;
            $responsePayload = $this->applyCanonicalOrderCode([
                'message' => 'Pesanan berhasil disimpan.',
                'synced_order_id' => $imported['order']->id,
                'saved_order' => (new OrderResource($imported['order']))->resolve(),
                'order_created' => $imported['created'],
                'order_code' => $canonicalCode,
                'order' => $validated['order'],
                'handoff' => $validated['handoff'] ?? null,
                'handoff_links' => $validated['handoff_links'] ?? null,
            ], $originalCode, $canonicalCode);

            return response()->json($responsePayload);
        } catch (Throwable $e) {
            Log::error('Percobaan ulang simpan pesanan chatbot gagal.', [
                'session_id' => $sessionId,
                'order_code' => $validated['order']['order_code'] ?? null,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Penyimpanan ulang pesanan masih gagal. Silakan coba lagi beberapa saat.',
                'code' => 'ORDER_PERSISTENCE_FAILED',
                'retryable' => true,
                'pending_order' => $validated['order'],
                'handoff' => $validated['handoff'] ?? null,
                'handoff_links' => $validated['handoff_links'] ?? null,
            ], 500);
        }
    }

    /**
     * Check FastAPI chatbot health status.
     */
    public function health(): JsonResponse
    {
        $baseUrl = rtrim((string) config('services.chatbot.url', 'http://127.0.0.1:8001'), '/');
        $timeout = (int) config('services.chatbot.timeout', 30);

        try {
            $response = Http::timeout($timeout)->acceptJson()->get("{$baseUrl}/health");
        } catch (Throwable) {
            return response()->json([
                'status' => 'unreachable',
                'message' => 'Layanan chatbot sedang tidak tersedia.',
            ], 502);
        }

        return response()->json(
            $response->json() ?? ['status' => $response->successful() ? 'ok' : 'error'],
            $response->successful() ? 200 : 502
        );
    }

    private function applyCanonicalOrderCode(array $payload, string $originalCode, string $canonicalCode): array
    {
        if ($originalCode === '' || $canonicalCode === '' || $originalCode === $canonicalCode) {
            if (array_key_exists('order_code', $payload) && $canonicalCode !== '') {
                $payload['order_code'] = $canonicalCode;
            }

            return $payload;
        }

        $encodedOriginal = rawurlencode($originalCode);
        $encodedCanonical = rawurlencode($canonicalCode);
        $replaceCode = static fn (string $text): string => str_replace(
            [$originalCode, $encodedOriginal],
            [$canonicalCode, $encodedCanonical],
            $text
        );

        $payload['order_code'] = $canonicalCode;

        if (is_array($payload['order'] ?? null)) {
            $payload['order']['order_code'] = $canonicalCode;
        }

        if (is_string($payload['reply'] ?? null)) {
            $payload['reply'] = str_replace($originalCode, $canonicalCode, $payload['reply']);
        }

        if (is_array($payload['handoff'] ?? null)) {
            foreach (['url', 'text'] as $field) {
                if (is_string($payload['handoff'][$field] ?? null)) {
                    $payload['handoff'][$field] = $replaceCode($payload['handoff'][$field]);
                }
            }
        }

        if (is_array($payload['handoff_links'] ?? null)) {
            foreach ($payload['handoff_links'] as $key => $value) {
                if (is_string($value)) {
                    $payload['handoff_links'][$key] = $replaceCode($value);
                }
            }
        }

        return $payload;
    }

    private function resolveBuyerToken(Request $request): string
    {
        $token = $request->session()->get('chat_buyer_token');
        if (! is_string($token) || $token === '') {
            $token = (string) Str::uuid();
            $request->session()->put('chat_buyer_token', $token);
        }

        return $token;
    }

    private function authorizeOrClaimSession(string $sessionId, string $buyerToken): bool
    {
        $chatSession = ChatSession::query()
            ->where('session_id', $sessionId)
            ->first();

        if ($chatSession !== null) {
            return hash_equals($chatSession->buyer_session_token, $buyerToken);
        }

        ChatSession::create([
            'session_id' => $sessionId,
            'buyer_session_token' => $buyerToken,
        ]);

        return true;
    }
}
