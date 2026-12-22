<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'is_urgent' => 'boolean',
    ];

    protected static function booted(): void
    {
        static::updated(function (OrderItem $orderItem) {
            if (! $orderItem->wasChanged('status')) {
                return;
            }

            $oldStatus = strtolower((string) $orderItem->getOriginal('status'));
            $newStatus = strtolower((string) $orderItem->status);
            $date = Carbon::parse($orderItem->delivery_date)->toDateString();

            if ($oldStatus !== 'completed' && $newStatus === 'completed') {
                $stock = DailyProductionStock::where('product_id', $orderItem->product_id)
                    ->whereDate('production_date', $date)
                    ->first();

                if ($stock) {
                    $stock->update([
                        'ready_quantity' => max(0, $stock->ready_quantity - $orderItem->quantity),
                    ]);
                }
            } elseif ($oldStatus === 'completed' && $newStatus !== 'completed') {
                $stock = DailyProductionStock::firstOrCreate(
                    [
                        'product_id' => $orderItem->product_id,
                        'production_date' => $date,
                    ],
                    ['ready_quantity' => 0]
                );

                $stock->increment('ready_quantity', $orderItem->quantity);
            }
        });
    }

    public function transaction()
    {
        return $this->belongsTo(Transaction::class);
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function lalamove()
    {
        return $this->hasOne(LalamoveRider::class, 'order_item_id');
    }
}
