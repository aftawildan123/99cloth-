<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Tracks ownership of a chatbot conversation session by buyer browser session token.
 */
class ChatSession extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'session_id',
        'buyer_session_token',
        'order_id',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
