<?php

namespace App\Http\Requests\Order;

use App\Http\Requests\Concerns\ValidatesOrderItems;
use App\Models\Order;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates admin updates to an existing order and its items.
 */
class UpdateOrderRequest extends FormRequest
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
            'customer_name' => ['required', 'string', 'max:150'],
            'customer_contact' => ['nullable', 'string', 'max:100'],
            'pic_name' => ['nullable', 'string', 'max:100'],
            'order_date' => ['required', 'string', 'date_format:Ymd'],
            'deadline' => ['required', 'string', 'date_format:Ymd', 'after_or_equal:order_date'],
            'pickup_time' => ['nullable', 'date_format:H:i'],
            'completion_date' => ['nullable', 'string', 'date_format:Ymd'],
            'status' => ['sometimes', 'string', Rule::in(Order::STATUSES)],
            'down_payment' => ['nullable', 'numeric', 'min:0'],
            'total_payment' => ['nullable', 'numeric', 'min:0'],
            'order_summary' => ['nullable', 'string'],
            'admin_notes' => ['nullable', 'string'],
        ], $this->orderItemRules(true));
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->orderValidationMessages();
    }
}
