<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Conversation log entry recorded per user/bot turn from the chat gateway.
 */
class ChatLog extends Model
{
    public const ROLE_USER = 'user';

    public const ROLE_BOT = 'bot';

    public $timestamps = false;

    /** @var list<string> */
    protected $fillable = [
        'session_id',
        'order_id',
        'draft_id',
        'role',
        'message',
        'intent',
        'created_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    /**
     * Order linked to this chat log, if converted.
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
