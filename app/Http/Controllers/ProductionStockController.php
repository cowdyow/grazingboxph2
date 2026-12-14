<?php

namespace App\Http\Controllers;

use App\Models\DailyProductionStock;
use Carbon\Carbon;
use Illuminate\Http\Request;

class ProductionStockController extends Controller
{
    public function __invoke(Request $request)
    {
        $validated = $request->validate([
            'product_id' => 'required|exists:products,id',
            'production_date' => 'required|date',
            'ready_quantity' => 'required|integer|min:0',
        ]);

        $date = Carbon::parse($validated['production_date'])->toDateString();

        DailyProductionStock::updateOrCreate(
            [
                'product_id' => $validated['product_id'],
                'production_date' => $date,
            ],
            [
                'ready_quantity' => $validated['ready_quantity'],
            ]
        );

        return redirect()->back()->with('success', 'Ready stock updated.');
    }
}
