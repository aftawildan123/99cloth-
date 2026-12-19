<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Customer order model created manually by admin, from chatbot, or from public web checkout.
 */
class Order extends Model
{
    public const SOURCE_MANUAL = 'manual';

    public const SOURCE_CHATBOT = 'chatbot';

    public const SOURCE_WEB = 'web';

    /** @var list<string> */
    public const SOURCES = [
        self::SOURCE_MANUAL,
        self::SOURCE_CHATBOT,
        self::SOURCE_WEB,
    ];

    public const STATUS_DRAFT = 'draft';

    public const STATUS_KONSULTASI = 'konsultasi';

    public const STATUS_MENUNGGU_DP = 'menunggu_dp';

    public const STATUS_DESAIN = 'desain';

    public const STATUS_VALIDASI_DESAIN = 'validasi_desain';

    public const STATUS_PRODUKSI = 'produksi';

    public const STATUS_MENUNGGU_PELUNASAN = 'menunggu_pelunasan';

    public const STATUS_SELESAI = 'selesai';

    public const STATUS_DIBATALKAN = 'dibatalkan';

    /** @var list<string> */
    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_KONSULTASI,
        self::STATUS_MENUNGGU_DP,
        self::STATUS_DESAIN,
        self::STATUS_VALIDASI_DESAIN,
        self::STATUS_PRODUKSI,
        self::STATUS_MENUNGGU_PELUNASAN,
        self::STATUS_SELESAI,
        self::STATUS_DIBATALKAN,
    ];

    /** @var array<string, string> */
    public const STATUS_LABELS = [
        self::STATUS_DRAFT => 'Menunggu konfirmasi admin',
        self::STATUS_KONSULTASI => 'Konsultasi dengan admin',
        self::STATUS_MENUNGGU_DP => 'Menunggu pembayaran DP',
        self::STATUS_DESAIN => 'Proses desain',
        self::STATUS_VALIDASI_DESAIN => 'Validasi desain',
        self::STATUS_PRODUKSI => 'Sedang diproduksi',
        self::STATUS_MENUNGGU_PELUNASAN => 'Menunggu pelunasan',
        self::STATUS_SELESAI => 'Selesai siap diambil',
        self::STATUS_DIBATALKAN => 'Dibatalkan',
    ];

    /** @var list<string> */
    protected $fillable = [
        'order_code',
        'draft_id',
        'source',
        'customer_name',
        'customer_contact',
        'customer_whatsapp',
        'pic_name',
        'order_date',
        'deadline',
        'pickup_time',
        'completion_date',
        'status',
        'down_payment',
        'total_payment',
        'order_summary',
        'admin_notes',
        'source_created_at',
        'tracking_token',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'order_date' => 'date',
            'deadline' => 'date',
            'completion_date' => 'date',
            'down_payment' => 'integer',
            'total_payment' => 'integer',
        ];
    }

    /**
     * Human-readable Indonesian label for the current status.
     */
    public function statusLabel(): string
    {
        return self::STATUS_LABELS[$this->status] ?? $this->status;
    }

    /**
     * Line items belonging to this order.
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * Status transition history entries for this order.
     */
    public function statusHistories(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('id');
    }

    /**
     * Chatbot conversation logs associated with this order.
     */
    public function chatLogs(): HasMany
    {
        return $this->hasMany(ChatLog::class);
    }

    /**
     * Customer-uploaded design reference images for this order.
     */
    public function designs(): HasMany
    {
        return $this->hasMany(OrderDesign::class)->orderBy('id');
    }

    /**
     * Admin-uploaded production progress and finished product photos.
     */
    public function productionPhotos(): HasMany
    {
        return $this->hasMany(OrderProductionPhoto::class)->orderBy('id');
    }
}
