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
}
