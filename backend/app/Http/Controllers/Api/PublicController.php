<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\StoreContactMessageRequest;
use App\Http\Requests\Public\StoreWebOrderRequest;
use App\Http\Resources\OrderTrackingResource;
use App\Http\Resources\ProductResource;
use App\Models\Color;
use App\Models\ContactMessage;
use App\Models\Order;
use App\Models\OrderDesign;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Public endpoints for catalog, web checkout, order tracking, and contact form.
 */
class PublicController extends Controller
{
    public function __construct(private readonly OrderService $orderService) {}

    /**
     * Return active products, common colors, and site settings for the public website.
     */
    public function catalog(): JsonResponse
    {
        $products = Product::query()
            ->where('is_active', true)
            ->with([
                'materials' => fn ($query) => $query->orderBy('materials.id'),
                'sizeCharts',
            ])
            ->orderBy('id')
            ->get();

        $colors = Color::query()->orderBy('name')->pluck('name')->values();
        $settings = SiteSetting::query()->pluck('value', 'key');

        return response()->json([
            'products' => ProductResource::collection($products),
            'colors' => $colors,
            'site_settings' => $settings,
        ]);
    }

    /**
     * Stream official fabric color catalog PDF from backend/docs/KODE WARNA/.
     */
    public function colorCatalogPdf(string $slug)
    {
        $map = [
            'cotton-combed' => 'E - KATALOG COTTON COMBED BCI SUPERSOFT.pdf',
            'nagata-drill' => 'NAGATA DRILL KATALOG.pdf',
            'american-drill' => 'AMERICAN DRILL KATALOG.pdf',
            'japan-drill' => 'JAPAN DRILL KATALOG.pdf',
        ];

        $filename = $map[strtolower(trim($slug))] ?? null;
        if ($filename === null) {
            return response()->json(['message' => 'Katalog warna tidak ditemukan.'], 404);
        }

        $path = base_path('docs/KODE WARNA/'.$filename);
        if (! is_file($path)) {
            return response()->json(['message' => 'File katalog warna tidak tersedia.'], 404);
        }

        return response()->file($path, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$filename.'"',
        ]);
    }

    /**
     * Show a single active product by its code.
     */
    public function showProduct(string $code): ProductResource|JsonResponse
    {
        $product = Product::query()
            ->where('is_active', true)
            ->where('code', strtoupper($code))
            ->with([
                'materials' => fn ($query) => $query->orderBy('materials.id'),
                'sizeCharts',
            ])
            ->first();

        if ($product === null) {
            return response()->json([
                'message' => 'Produk tidak ditemukan.',
            ], 404);
        }

        return new ProductResource($product);
    }

    /**
     * Create an order from the public web checkout form.
     */
    public function storeOrder(StoreWebOrderRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $validated['status'] = Order::STATUS_DRAFT;
        $validated['down_payment'] = null;
        $validated['total_payment'] = null;

        $digits = preg_replace('/[^0-9]/', '', (string) $validated['customer_contact']) ?? '';
        if (str_starts_with($digits, '08')) {
            $normalizedWa = '+62'.substr($digits, 1);
        } elseif (str_starts_with($digits, '62')) {
            $normalizedWa = '+'.$digits;
        } else {
            $normalizedWa = (string) $validated['customer_contact'];
        }
        $validated['customer_whatsapp'] = $normalizedWa;

        $order = $this->orderService->createOrder(
            $validated,
            Order::SOURCE_WEB,
            true
        );

        return response()->json([
            'message' => 'Pesanan berhasil dikirim dan menunggu konfirmasi admin.',
            'order_code' => $order->order_code,
            'status' => $order->status,
            'status_label' => Order::STATUS_LABELS[$order->status] ?? $order->status,
            'data' => new OrderTrackingResource($order),
        ], 201);
    }

    /**
     * Upload customer reference design images for a recently created web draft order.
     */
    public function storeDesigns(Request $request, string $orderCode): JsonResponse
    {
        $normalizedCode = strtoupper(trim($orderCode));
        $order = Order::query()->where('order_code', $normalizedCode)->first();

        if ($order === null) {
            return response()->json([
                'message' => 'Pesanan tidak ditemukan.',
            ], 404);
        }

        if ($order->source !== Order::SOURCE_WEB) {
            return response()->json([
                'message' => 'Unggah desain hanya diperbolehkan untuk pesanan dari situs web.',
            ], 403);
        }

        if ($order->status !== Order::STATUS_DRAFT) {
            return response()->json([
                'message' => 'Unggah desain hanya diperbolehkan saat status pesanan masih menunggu konfirmasi.',
            ], 403);
        }

        if ($order->created_at === null || $order->created_at->lte(now()->subMinutes(60))) {
            return response()->json([
                'message' => 'Batas waktu unggah desain (60 menit setelah pemesanan) telah berakhir.',
            ], 403);
        }

        $validated = $request->validate([
            'designs' => ['required', 'array', 'min:1', 'max:5'],
            'designs.*' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'designs.required' => 'Pilih minimal 1 gambar desain.',
            'designs.max' => 'Maksimal 5 gambar desain per pesanan.',
            'designs.*.image' => 'Semua file harus berupa gambar yang valid.',
            'designs.*.mimes' => 'Format gambar harus JPG, JPEG, PNG, atau WEBP.',
            'designs.*.max' => 'Ukuran maksimal tiap gambar adalah 5 MB.',
        ]);

        $files = $validated['designs'];
        $existingCount = $order->designs()->count();

        if (($existingCount + count($files)) > 5) {
            return response()->json([
                'message' => 'Total gambar desain untuk pesanan ini tidak boleh melebihi 5 file.',
            ], 403);
        }

        $created = [];
        foreach ($files as $file) {
            $ext = strtolower((string) ($file->guessExtension() ?: 'jpg'));
            if ($ext === 'jpeg') {
                $ext = 'jpg';
            }
            $filename = Str::random(40).'.'.$ext;
            $path = $file->storeAs("designs/{$order->id}", $filename, 'public');

            $originalName = preg_replace('/[^A-Za-z0-9._-]/', '_', (string) $file->getClientOriginalName());
            $originalName = Str::limit(trim((string) $originalName, '_'), 150, '') ?: $filename;

            $design = OrderDesign::create([
                'order_id' => $order->id,
                'path' => $path,
                'original_name' => $originalName,
                'mime' => (string) ($file->getMimeType() ?: 'image/jpeg'),
                'size' => (int) $file->getSize(),
            ]);

            $created[] = [
                'id' => $design->id,
                'name' => $design->original_name,
                'size' => $design->size,
            ];
        }

        return response()->json([
            'data' => $created,
        ], 201);
    }

    /**
     * Track an order by order_code (query param or route segment).
     */
    public function track(Request $request, ?string $identifier = null): OrderTrackingResource|JsonResponse
    {
        $orderCode = trim((string) ($request->query('order_code') ?? ''));
        $lookup = $identifier !== null ? trim($identifier) : $orderCode;
        $normalized = strtoupper($lookup);

        if ($normalized === '') {
            return response()->json([
                'message' => 'Masukkan kode pesanan Anda.',
            ], 422);
        }

        $order = Order::query()
            ->with(['items.product', 'items.material', 'items.sizes', 'statusHistories', 'productionPhotos'])
            ->where('order_code', $normalized)
            ->first();

        if ($order === null) {
            return response()->json([
                'message' => 'Pesanan tidak ditemukan. Periksa kembali kode pesanan Anda.',
            ], 404);
        }

        return new OrderTrackingResource($order);
    }

    /**
     * Store a public contact/inquiry message.
     */
    public function storeContact(StoreContactMessageRequest $request): JsonResponse
    {
        $contact = ContactMessage::create([
            'name' => $request->validated('name'),
            'contact' => $request->validated('contact'),
            'message' => $request->validated('message'),
            'is_read' => false,
        ]);

        return response()->json([
            'message' => 'Pesan Anda berhasil dikirim. Tim kami akan segera menghubungi Anda.',
            'data' => [
                'id' => $contact->id,
                'name' => $contact->name,
                'contact' => $contact->contact,
                'message' => $contact->message,
                'created_at' => $contact->created_at?->toISOString(),
            ],
        ], 201);
    }
}
