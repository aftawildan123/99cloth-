<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Admin controller for reading and managing incoming public contact messages.
 */
class AdminContactController extends Controller
{
    /**
     * List incoming contact messages with optional unread filter.
     */
    public function index(Request $request): JsonResponse
    {
        $perPage = max(1, min(100, (int) $request->query('per_page', 15)));
        $unreadOnly = $request->boolean('unread');

        $query = ContactMessage::query()->latest('id');

        if ($unreadOnly) {
            $query->where('is_read', false);
        }

        $paginated = $query->paginate($perPage);

        return response()->json([
            'data' => $paginated->items(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'unread_count' => ContactMessage::query()->where('is_read', false)->count(),
            ],
        ]);
    }

    /**
     * Mark a contact message as read (or unread).
     */
    public function markRead(Request $request, ContactMessage $contactMessage): JsonResponse
    {
        $isRead = $request->has('is_read') ? $request->boolean('is_read') : true;

        $contactMessage->update([
            'is_read' => $isRead,
        ]);

        return response()->json([
            'message' => $isRead ? 'Pesan ditandai sudah dibaca.' : 'Pesan ditandai belum dibaca.',
            'data' => $contactMessage,
        ]);
    }

    /**
     * Delete a contact message.
     */
    public function destroy(ContactMessage $contactMessage): JsonResponse
    {
        $contactMessage->delete();

        return response()->json([
            'message' => 'Pesan berhasil dihapus.',
        ]);
    }
}
