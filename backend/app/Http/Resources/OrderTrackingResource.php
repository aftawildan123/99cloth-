<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * Public-safe order tracking representation without sensitive tokens, raw amounts, or contacts.
 */
class OrderTrackingResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $dpAmount = $this->down_payment !== null ? (float) $this->down_payment : 0.0;
        $totalAmount = $this->total_payment !== null ? (float) $this->total_payment : 0.0;
        $hasDpReceipt = $dpAmount > 0;
        $hasLunasReceipt = $this->status === Order::STATUS_SELESAI
            || ($totalAmount > 0 && $dpAmount >= $totalAmount);

        $digitalReceipt = null;
        if ($hasDpReceipt || $hasLunasReceipt) {
            $histories = $this->relationLoaded('statusHistories') ? $this->statusHistories : collect();
            $dpHistory = $histories->first(fn ($h) => in_array($h->status, [
                Order::STATUS_DESAIN,
                Order::STATUS_VALIDASI_DESAIN,
                Order::STATUS_PRODUKSI,
                Order::STATUS_MENUNGGU_PELUNASAN,
                Order::STATUS_SELESAI,
            ], true));
            $lunasHistory = $histories->firstWhere('status', Order::STATUS_SELESAI);

            $remaining = $hasLunasReceipt
                ? 0.0
                : ($totalAmount > 0 ? max(0.0, $totalAmount - $dpAmount) : null);

            $digitalReceipt = [
                'has_dp_receipt' => $hasDpReceipt,
                'has_lunas_receipt' => $hasLunasReceipt,
                'dp_receipt_no' => 'INV-DP-'.$this->order_code,
                'lunas_receipt_no' => 'INV-LUNAS-'.$this->order_code,
                'total_amount' => $totalAmount > 0 ? $totalAmount : null,
                'dp_amount' => $hasDpReceipt ? $dpAmount : null,
                'remaining_amount' => $remaining,
                'dp_paid_at' => $dpHistory?->created_at?->toISOString() ?: $this->updated_at?->toISOString(),
                'paid_off_at' => $this->completion_date?->format('Y-m-d')
                    ?: ($lunasHistory?->created_at?->toISOString() ?: $this->updated_at?->toISOString()),
            ];
        }

        return [
            'order_code' => $this->order_code,
            'source' => $this->source,
            'customer_name' => $this->maskCustomerName((string) $this->customer_name),
            'order_date' => $this->order_date?->format('Y-m-d'),
            'deadline' => $this->deadline?->format('Y-m-d'),
            'pickup_time' => $this->pickup_time,
            'completion_date' => $this->completion_date?->format('Y-m-d'),
            'status' => $this->status,
            'status_label' => Order::STATUS_LABELS[$this->status] ?? $this->status,
            'order_summary' => $this->order_summary,
            'digital_receipt' => $digitalReceipt,
            'items' => OrderItemResource::collection($this->whenLoaded('items')),
            'production_photos' => $this->whenLoaded('productionPhotos', function () {
                return $this->productionPhotos->map(fn ($photo): array => [
                    'id' => $photo->id,
                    'caption' => $photo->caption,
                    'stage' => $photo->stage,
                    'stage_label' => Order::STATUS_LABELS[$photo->stage] ?? ucfirst((string) $photo->stage),
                    'url' => Storage::url($photo->path),
                    'created_at' => $photo->created_at?->toISOString(),
                ])->values();
            }),
            'status_histories' => $this->whenLoaded('statusHistories', function () {
                return $this->statusHistories->map(fn ($history): array => [
                    'status' => $history->status,
                    'status_label' => Order::STATUS_LABELS[$history->status] ?? $history->status,
                    'created_at' => $history->created_at?->toISOString(),
                ])->values();
            }),
        ];
    }

    /**
     * Mask customer name for public tracking (e.g. "Budi Santoso" -> "Budi S.").
     */
    private function maskCustomerName(string $name): string
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        $parts = array_values(array_filter($parts, fn (string $p): bool => $p !== ''));

        if (count($parts) === 0) {
            return 'Pelanggan';
        }

        if (count($parts) === 1) {
            return $parts[0];
        }

        $secondInitial = mb_strtoupper(mb_substr($parts[1], 0, 1));

        return "{$parts[0]} {$secondInitial}.";
    }
}
