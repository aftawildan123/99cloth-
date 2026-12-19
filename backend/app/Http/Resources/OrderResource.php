<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * Serializes an order with its line items, status histories, and optional chat logs.
 */
class OrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_code' => $this->order_code,
            'draft_id' => $this->draft_id,
            'source' => $this->source,
            'customer_name' => $this->customer_name,
            'customer_contact' => $this->customer_contact,
            'customer_whatsapp' => $this->customer_whatsapp,
            'pic_name' => $this->pic_name,
            'order_date' => $this->order_date?->format('Y-m-d'),
            'deadline' => $this->deadline?->format('Y-m-d'),
            'pickup_time' => $this->pickup_time,
            'completion_date' => $this->completion_date?->format('Y-m-d'),
            'status' => $this->status,
            'status_label' => Order::STATUS_LABELS[$this->status] ?? $this->status,
            'down_payment' => $this->down_payment !== null ? (float) $this->down_payment : null,
            'total_payment' => $this->total_payment !== null ? (float) $this->total_payment : null,
            'order_summary' => $this->order_summary,
            'admin_notes' => $this->admin_notes,
            'tracking_token' => $this->tracking_token,
            'items' => OrderItemResource::collection($this->whenLoaded('items')),
            'status_histories' => $this->whenLoaded('statusHistories', function () {
                return $this->statusHistories->map(fn ($history): array => [
                    'id' => $history->id,
                    'status' => $history->status,
                    'status_label' => Order::STATUS_LABELS[$history->status] ?? $history->status,
                    'note' => $history->note,
                    'created_at' => $history->created_at?->toISOString(),
                ])->values();
            }),
            'chat_logs' => $this->whenLoaded('chatLogs', function () {
                return $this->chatLogs->map(fn ($log): array => [
                    'id' => $log->id,
                    'session_id' => $log->session_id,
                    'draft_id' => $log->draft_id,
                    'role' => $log->role,
                    'message' => $log->message,
                    'intent' => $log->intent,
                    'created_at' => $log->created_at?->toISOString(),
                ])->values();
            }),
            'designs' => $this->whenLoaded('designs', function () {
                return $this->designs->map(fn ($design): array => [
                    'id' => $design->id,
                    'name' => $design->original_name,
                    'size' => $design->size,
                    'url' => Storage::url($design->path),
                ])->values();
            }),
            'production_photos' => $this->whenLoaded('productionPhotos', function () {
                return $this->productionPhotos->map(fn ($photo): array => [
                    'id' => $photo->id,
                    'name' => $photo->original_name,
                    'caption' => $photo->caption,
                    'stage' => $photo->stage,
                    'size' => $photo->size,
                    'url' => Storage::url($photo->path),
                    'created_at' => $photo->created_at?->toISOString(),
                ])->values();
            }),
            'created_at' => $this->source_created_at ?: $this->created_at?->toIso8601String(),
            'source_created_at' => $this->source_created_at,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
