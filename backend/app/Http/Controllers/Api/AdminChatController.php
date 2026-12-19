<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChatLog;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminChatController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $dateParam = trim((string) $request->query('date', ''));
        $targetDate = preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateParam) === 1
            ? $dateParam
            : null;

        $todayWib = now('Asia/Jakarta')->toDateString();

        $allLogs = ChatLog::query()
            ->with(['order:id,order_code,customer_name,status'])
            ->orderBy('id')
            ->get();

        $grouped = $allLogs->groupBy('session_id');
        $sessionsToday = 0;
        $draftsCreated = 0;
        $sessions = [];

        foreach ($grouped as $sessionId => $logs) {
            /** @var ChatLog $lastLog */
            $lastLog = $logs->last();
            $firstLog = $logs->first();

            $lastWib = $lastLog->created_at
                ? CarbonImmutable::parse($lastLog->created_at)->timezone('Asia/Jakarta')
                : null;
            $firstWib = $firstLog->created_at
                ? CarbonImmutable::parse($firstLog->created_at)->timezone('Asia/Jakarta')
                : null;

            $sessionDate = $lastWib?->toDateString() ?? $firstWib?->toDateString();
            if ($sessionDate === $todayWib) {
                $sessionsToday++;
            }

            $linkedLog = $logs->first(fn (ChatLog $l) => $l->order !== null);
            $order = $linkedLog?->order;
            if ($order !== null) {
                $draftsCreated++;
            }

            if ($targetDate !== null && $sessionDate !== $targetDate) {
                continue;
            }

            $visitorShort = strtoupper(substr(md5((string) $sessionId), 0, 6));
            $displayName = $order?->customer_name ?: "Pengunjung #{$visitorShort}";
            $outcomeLabel = $order !== null ? 'Draf Dibuat' : 'Tanya Produk';

            $sessions[] = [
                'session_id' => (string) $sessionId,
                'display_name' => $displayName,
                'outcome_label' => $outcomeLabel,
                'last_message' => $lastLog->message,
                'last_time_wib' => $lastWib ? $lastWib->format('d/m/Y H:i').' WIB' : '-',
                'last_timestamp' => $lastWib?->timestamp ?? 0,
                'messages_count' => $logs->count(),
                'order_id' => $order?->id,
                'order_code' => $order?->order_code,
            ];
        }

        usort($sessions, fn (array $a, array $b): int => $b['last_timestamp'] <=> $a['last_timestamp']);

        return response()->json([
            'summary' => [
                'sessions_today' => $sessionsToday,
                'drafts_created' => $draftsCreated,
                'total_sessions' => count($grouped),
            ],
            'data' => array_values($sessions),
        ]);
    }

    public function show(string $sessionId): JsonResponse
    {
        $logs = ChatLog::query()
            ->with(['order:id,order_code,customer_name,status'])
            ->where('session_id', $sessionId)
            ->orderBy('id')
            ->get();

        if ($logs->isEmpty()) {
            return response()->json(['message' => 'Riwayat percakapan tidak ditemukan.'], 404);
        }

        $linked = $logs->first(fn (ChatLog $l) => $l->order !== null)?->order;

        return response()->json([
            'session_id' => $sessionId,
            'order' => $linked ? [
                'id' => $linked->id,
                'order_code' => $linked->order_code,
                'customer_name' => $linked->customer_name,
                'status' => $linked->status,
                'status_label' => Order::STATUS_LABELS[$linked->status] ?? $linked->status,
            ] : null,
            'messages' => $logs->map(fn (ChatLog $l): array => [
                'id' => $l->id,
                'role' => $l->role,
                'message' => $l->message,
                'intent' => $l->intent,
                'time_wib' => $l->created_at
                    ? CarbonImmutable::parse($l->created_at)->timezone('Asia/Jakarta')->format('d/m/Y H:i').' WIB'
                    : '-',
            ])->values(),
        ]);
    }
}
