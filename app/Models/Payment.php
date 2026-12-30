<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Payment extends Model
{
    use HasFactory;

    public const TYPE_PENULIS = 'penulis';

    public const TYPE_DONASI = 'donasi';

    public const STATUS_PENDING = 'pending';

    public const STATUS_AWAITING = 'awaiting_verification';

    public const STATUS_PAID = 'paid';

    public const STATUS_FAILED = 'failed';

    public const STATUS_EXPIRED = 'expired';

    /** Harga aktivasi penulis: sekali bayar, upload sepuasnya. */
    public const AUTHOR_PRICE = 25000;

    protected $fillable = [
        'user_id', 'type', 'amount', 'status', 'gateway',
        'order_id', 'external_id', 'payload', 'paid_at',
    ];

    protected $casts = [
        'amount' => 'integer',
        'payload' => 'array',
        'paid_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isPaid(): bool
    {
        return $this->status === self::STATUS_PAID;
    }

    /**
     * Tandai lunas dan aktifkan penulis bila ini pembayaran penulis.
     * Idempotent: pembayaran yang sudah lunas tidak diproses ulang.
     */
    public function markAsPaid(array $attributes = []): bool
    {
        return DB::transaction(function () use ($attributes) {
            $payment = static::query()->lockForUpdate()->find($this->id);

            if (! $payment || $payment->isPaid()) {
                return false;
            }

            $payment->forceFill(array_merge($attributes, [
                'status' => self::STATUS_PAID,
                'paid_at' => $payment->paid_at ?? now(),
            ]))->save();

            if ($payment->type === self::TYPE_PENULIS && $payment->user) {
                $payment->user->forceFill(['is_author' => true])->save();
            }

            $this->refresh();

            return true;
        });
    }

    /** Kode unik untuk ditulis di pesan donasi Saweria, mis. RM-K7X2P9. */
    public static function generateOrderCode(): string
    {
        do {
            $code = 'RM-'.Str::upper(Str::random(6));
        } while (static::where('order_id', $code)->exists());

        return $code;
    }
}
