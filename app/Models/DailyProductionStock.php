<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DailyProductionStock extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'ready_quantity' => 'integer',
    ];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public static function reservedQuantity(int $productId, string $date, ?int $excludeOrderItemId = null): int
    {
        return (int) OrderItem::where('product_id', $productId)
            ->whereDate('delivery_date', $date)
            ->whereRaw('LOWER(status) = ?', ['ready'])
            ->when($excludeOrderItemId !== null, fn ($q) => $q->where('id', '!=', $excludeOrderItemId))
            ->sum('quantity');
    }

    public static function lockStockRow(int $productId, string $date): self
    {
        $stock = static::firstOrCreate(
            [
                'product_id' => $productId,
                'production_date' => $date,
            ],
            ['ready_quantity' => 0]
        );

        return static::whereKey($stock->id)->lockForUpdate()->firstOrFail();
    }
}
