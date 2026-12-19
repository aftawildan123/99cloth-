<?php

namespace App\Http\Requests\Public;

use App\Http\Requests\Concerns\ValidatesOrderItems;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Validates public web checkout orders submitted by customers.
 */
class StoreWebOrderRequest extends FormRequest
{
    use ValidatesOrderItems;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $rawContact = (string) ($this->input('customer_contact') ?: $this->input('customer_whatsapp', ''));
        $cleanContact = preg_replace('/[^0-9+]/', '', trim($rawContact)) ?? '';

        $this->merge([
            'order_date' => now('Asia/Jakarta')->format('Ymd'),
            'customer_contact' => $cleanContact,
        ]);

        $items = $this->input('items');

        if (! is_array($items)) {
            return;
        }

        $orderService = app(\App\Services\OrderService::class);
        $normalizedItems = [];

        foreach ($items as $index => $item) {
            if (! is_array($item)) {
                $normalizedItems[$index] = $item;
                continue;
            }

            if (isset($item['product_code']) && is_string($item['product_code'])) {
                $item['product_code'] = strtoupper(trim($item['product_code']));
            }

            if (isset($item['material_code']) && is_string($item['material_code'])) {
                $trimmedMaterial = trim($item['material_code']);
                $item['material_code'] = $trimmedMaterial === '' ? null : strtoupper($trimmedMaterial);
            }

            if (array_key_exists('sizes', $item) && is_array($item['sizes'])) {
                $item['sizes'] = $orderService->normalizeSizes($item['sizes']);
            }

            $normalizedItems[$index] = $item;
        }

        $this->merge(['items' => $normalizedItems]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return array_merge([
            'customer_name' => ['required', 'string', 'max:150'],
            'customer_contact' => ['required', 'string', 'max:20', 'regex:/^(\+?628|08)\d{7,13}$/'],
            'customer_whatsapp' => ['nullable', 'string', 'max:20'],
            'order_date' => ['required', 'string', 'date_format:Ymd'],
            'deadline' => ['nullable', 'string', 'date_format:Ymd', 'after_or_equal:order_date'],
            'pickup_time' => ['nullable', 'date_format:H:i'],
            'order_summary' => ['nullable', 'string'],
        ], $this->orderItemRules(false));
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return array_merge($this->orderValidationMessages(), [
            'customer_contact.required' => 'Nomor WhatsApp wajib diisi.',
            'customer_contact.regex' => 'Format nomor WhatsApp tidak valid. Gunakan awalan 08 atau 628 (minimal 10 digit angka).',
        ]);
    }
}
