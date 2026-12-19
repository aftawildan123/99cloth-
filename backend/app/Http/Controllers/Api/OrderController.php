<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Order\StoreDraftOrderRequest;
use App\Http\Requests\Order\StoreOrderRequest;
use App\Http\Requests\Order\UpdateOrderRequest;
use App\Http\Requests\Order\UpdateOrderStatusRequest;
use App\Http\Resources\OrderResource;
use App\Models\ChatLog;
use App\Models\Order;
use App\Models\OrderProductionPhoto;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Admin CRUD controller for managing orders and sequential status updates.
 */
class OrderController extends Controller
{
    public function __construct(private readonly OrderService $orderService) {}

    /**
     * List orders with optional search, status filter, source filter, and pagination.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search', $request->query('q', '')));
        $status = trim((string) $request->query('status', ''));
        $source = trim((string) $request->query('source', ''));
        $product = strtoupper(trim((string) $request->query('product', '')));
        $dateFrom = trim((string) $request->query('date_from', ''));
        $dateTo = trim((string) $request->query('date_to', ''));
        $perPage = max(1, min(100, (int) $request->query('per_page', 15)));

        $query = Order::query()
            ->with(['items.product', 'items.material', 'items.sizes'])
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($builder) use ($search): void {
                $builder->where('order_code', 'like', "%{$search}%")
                    ->orWhere('customer_name', 'like', "%{$search}%")
                    ->orWhere('customer_contact', 'like', "%{$search}%");
            });
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        if ($source !== '') {
            $query->where('source', $source);
        }

        if ($product !== '') {
            $query->whereHas('items.product', fn ($pq) => $pq->where('code', $product));
        }

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateFrom) === 1) {
            $query->whereDate('order_date', '>=', $dateFrom);
        }

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateTo) === 1) {
            $query->whereDate('order_date', '<=', $dateTo);
        }

        return OrderResource::collection($query->paginate($perPage));
    }

    /**
     * Create a new manual order from the admin dashboard.
     */
    public function store(StoreOrderRequest $request): JsonResponse
    {
        $order = $this->orderService->createOrder(
            $request->validated(),
            Order::SOURCE_MANUAL,
            false
        );

        return (new OrderResource($order))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display a single order with its items, sizes, status histories, and chat logs.
     */
    public function show(Order $order): OrderResource
    {
        $order->load(['items.product', 'items.material', 'items.sizes', 'statusHistories', 'chatLogs', 'designs', 'productionPhotos']);

        return new OrderResource($order);
    }

    /**
     * Update an existing order header and replace its line items.
     */
    public function update(UpdateOrderRequest $request, Order $order): OrderResource
    {
        $updated = $this->orderService->updateOrder($order, $request->validated());

        return new OrderResource($updated);
    }

    /**
     * Transition an order's status sequentially.
     */
    public function updateStatus(UpdateOrderStatusRequest $request, Order $order): OrderResource
    {
        $updated = $this->orderService->updateStatus($order, $request->validated());

        return new OrderResource($updated);
    }

    /**
     * Set or update the pickup date (deadline) and optional pickup time for an order.
     */
    public function updateSchedule(Request $request, Order $order): OrderResource
    {
        $validated = $request->validate([
            'deadline' => ['required', 'date'],
            'pickup_time' => ['nullable', 'string', 'max:20'],
        ], [
            'deadline.required' => 'Tanggal pengambilan wajib diisi.',
            'deadline.date' => 'Format tanggal pengambilan tidak valid.',
        ]);

        $order->deadline = $validated['deadline'];
        if (array_key_exists('pickup_time', $validated)) {
            $trimmedTime = trim((string) ($validated['pickup_time'] ?? ''));
            $order->pickup_time = $trimmedTime !== '' ? $trimmedTime : null;
        }
        $order->save();

        $order->load(['items.product', 'items.material', 'items.sizes', 'statusHistories', 'chatLogs', 'designs', 'productionPhotos']);

        return new OrderResource($order);
    }

    /**
     * Upload one or more production progress / finished product photos for an order.
     */
    public function storeProductionPhotos(Request $request, Order $order): JsonResponse
    {
        $validated = $request->validate([
            'photos' => ['required', 'array', 'min:1', 'max:10'],
            'photos.*' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'caption' => ['nullable', 'string', 'max:255'],
            'stage' => ['nullable', 'string', 'max:30'],
        ], [
            'photos.required' => 'Pilih minimal 1 foto produksi.',
            'photos.max' => 'Maksimal 10 foto sekaligus.',
            'photos.*.image' => 'Semua file harus berupa gambar yang valid.',
            'photos.*.mimes' => 'Format foto harus JPG, JPEG, PNG, atau WEBP.',
            'photos.*.max' => 'Ukuran maksimal tiap foto adalah 5 MB.',
        ]);

        $caption = trim((string) ($validated['caption'] ?? ''));
        $stage = trim((string) ($validated['stage'] ?? $order->status ?: 'produksi'));
        $uploadedBy = $request->user()?->id;

        $created = [];
        foreach ($validated['photos'] as $file) {
            $ext = strtolower((string) ($file->guessExtension() ?: 'jpg'));
            if ($ext === 'jpeg') {
                $ext = 'jpg';
            }
            $filename = Str::random(40).'.'.$ext;
            $path = $file->storeAs("production-photos/{$order->id}", $filename, 'public');

            $originalName = preg_replace('/[^A-Za-z0-9._-]/', '_', (string) $file->getClientOriginalName());
            $originalName = Str::limit(trim((string) $originalName, '_'), 150, '') ?: $filename;

            $photo = OrderProductionPhoto::create([
                'order_id' => $order->id,
                'path' => $path,
                'original_name' => $originalName,
                'mime' => (string) ($file->getMimeType() ?: 'image/jpeg'),
                'size' => (int) $file->getSize(),
                'caption' => $caption !== '' ? $caption : null,
                'stage' => $stage,
                'uploaded_by' => $uploadedBy,
            ]);

            $created[] = [
                'id' => $photo->id,
                'name' => $photo->original_name,
                'caption' => $photo->caption,
                'stage' => $photo->stage,
                'size' => $photo->size,
                'url' => Storage::url($photo->path),
                'created_at' => $photo->created_at?->toISOString(),
            ];
        }

        return response()->json([
            'message' => 'Foto produksi berhasil diunggah.',
            'data' => $created,
        ], 201);
    }

    /**
     * Delete a production progress photo from an order.
     */
    public function destroyProductionPhoto(Order $order, OrderProductionPhoto $photo): JsonResponse
    {
        if ($photo->order_id !== $order->id) {
            return response()->json(['message' => 'Foto produksi tidak ditemukan.'], 404);
        }

        if ($photo->path && Storage::disk('public')->exists($photo->path)) {
            Storage::disk('public')->delete($photo->path);
        }

        $photo->delete();

        return response()->json([
            'message' => 'Foto produksi berhasil dihapus.',
        ]);
    }

    /**
     * List distinct non-empty PIC names previously used on orders.
     */
    public function pics(): JsonResponse
    {
        $pics = Order::query()
            ->whereNotNull('pic_name')
            ->where('pic_name', '!=', '')
            ->distinct()
            ->orderBy('pic_name')
            ->pluck('pic_name')
            ->values();

        return response()->json(['data' => $pics]);
    }

    /**
     * Store a draft order from the chatbot API idempotently by draft_id.
     */
    public function storeDraft(StoreDraftOrderRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $existing = Order::query()->where('draft_id', $validated['draft_id'])->first();

        if ($existing !== null) {
            return response()->json([
                'order_id' => $existing->id,
                'order_code' => $existing->order_code,
                'status' => $existing->status,
                'tracking_token' => $existing->tracking_token,
            ], 200);
        }

        $order = DB::transaction(function () use ($validated): Order {
            $order = $this->orderService->createOrder(
                $validated,
                Order::SOURCE_CHATBOT,
                true
            );

            if (! empty($validated['raw_message'])) {
                ChatLog::create([
                    'session_id' => $validated['session_id'] ?? $validated['draft_id'],
                    'order_id' => $order->id,
                    'draft_id' => $validated['draft_id'],
                    'role' => ChatLog::ROLE_USER,
                    'message' => $validated['raw_message'],
                    'created_at' => now(),
                ]);
            }

            return $order;
        });

        return response()->json([
            'order_id' => $order->id,
            'order_code' => $order->order_code,
            'status' => $order->status,
            'tracking_token' => $order->tracking_token,
        ], 201);
    }
}
