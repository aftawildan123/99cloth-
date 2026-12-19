<?php

namespace App\Http\Requests\Order;

use App\Models\Order;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates sequential status transitions for an order.
 */
class UpdateOrderStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'status' => ['required', 'string', Rule::in(Order::STATUSES)],
            'note' => ['nullable', 'string', 'max:500'],
            'admin_notes' => ['nullable', 'string'],
            'down_payment' => ['nullable', 'numeric', 'min:0'],
            'total_payment' => ['nullable', 'numeric', 'min:0'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'status.required' => 'Status baru wajib diisi.',
            'status.in' => 'Status pesanan tidak valid.',
            'note.max' => 'Catatan status maksimal 500 karakter.',
            'down_payment.numeric' => 'Nominal DP harus berupa angka.',
            'down_payment.min' => 'Nominal DP tidak boleh negatif.',
            'total_payment.numeric' => 'Total pembayaran harus berupa angka.',
            'total_payment.min' => 'Total pembayaran tidak boleh negatif.',
        ];
    }
}
