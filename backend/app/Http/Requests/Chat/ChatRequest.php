<?php

namespace App\Http\Requests\Chat;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Validates incoming chat messages forwarded to the FastAPI chatbot.
 */
class ChatRequest extends FormRequest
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
            'session_id' => ['required', 'string', 'max:150'],
            'text' => ['required', 'string', 'max:2500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'session_id.required' => 'session_id wajib diisi.',
            'session_id.max' => 'session_id maksimal 150 karakter.',
            'text.required' => 'Pesan (text) wajib diisi.',
            'text.max' => 'Pesan (text) maksimal 2500 karakter.',
        ];
    }
}
