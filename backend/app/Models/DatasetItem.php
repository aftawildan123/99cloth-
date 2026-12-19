<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Flattened order-item-size row in the living dataset (historis & aktif).
 */
class DatasetItem extends Model
{
    public const ORIGIN_HISTORIS = 'historis';

    public const ORIGIN_AKTIF = 'aktif';

    /** @var list<string> */
    public const ORIGINS = [
        self::ORIGIN_HISTORIS,
        self::ORIGIN_AKTIF,
    ];

    /** @var list<string> */
    protected $fillable = [
        'origin',
        'order_code',
        'product_type',
        'produk_label',
        'material',
        'variant',
        'size',
        'quantity',
        'unit_price',
        'subtotal',
        'customer_name',
        'pic_name',
        'order_date',
        'deadline',
        'completion_date',
        'status',
        'down_payment',
        'total_payment',
        'remaining_payment',
        'order_year',
        'order_month',
        'durasi_pengerjaan',
        'delay_days',
        'status_ketepatan',
        'tipe_customer',
        'items_total',
        'total_qty',
        'selisih',
        'is_match',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'unit_price' => 'integer',
            'subtotal' => 'integer',
            'order_date' => 'date:Y-m-d',
            'deadline' => 'date:Y-m-d',
            'completion_date' => 'date:Y-m-d',
            'down_payment' => 'integer',
            'total_payment' => 'integer',
            'remaining_payment' => 'integer',
            'order_year' => 'integer',
            'order_month' => 'integer',
            'durasi_pengerjaan' => 'integer',
            'delay_days' => 'integer',
            'items_total' => 'integer',
            'total_qty' => 'integer',
            'selisih' => 'integer',
            'is_match' => 'boolean',
        ];
    }
}
