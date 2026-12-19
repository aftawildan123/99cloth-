<?php

namespace App\Http\Requests\Order;

use App\Http\Requests\Concerns\ValidatesOrderItems;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Validates draft orders submitted by the chatbot service.
 */
class StoreDraftOrderRequest extends FormRequest
{
    use ValidatesOrderItems;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return array_merge([
            'draft_id' => ['required', 'string', 'max:80'],
            'session_id' => ['nullable', 'string', 'max:150'],
            'customer_name' => ['required', 'string', 'max:150'],
            'customer_contact' => ['nullable', 'string', 'max:100'],
            'order_date' => ['required', 'string', 'date_format:Ymd'],
            'deadline' => ['required', 'string', 'date_format:Ymd', 'after_or_equal:order_date'],
            'pickup_time' => ['nullable', 'date_format:H:i'],
            'order_summary' => ['nullable', 'string'],
            'raw_message' => ['nullable', 'string'],
        ], $this->orderItemRules(false));
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return array_merge($this->orderValidationMessages(), [
            'draft_id.required' => 'draft_id wajib diisi.',
            'draft_id.max' => 'draft_id maksimal 80 karakter.',
        ]);
    }
}
