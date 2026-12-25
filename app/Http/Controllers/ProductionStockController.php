<?php

namespace App\Http\Controllers;

use App\Models\DailyProductionStock;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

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
        $productId = (int) $validated['product_id'];
        $newQuantity = (int) $validated['ready_quantity'];
        $errorMessage = null;

        DB::transaction(function () use ($productId, $date, $newQuantity, &$errorMessage) {
            $stock = DailyProductionStock::lockStockRow($productId, $date);
            $reserved = DailyProductionStock::reservedQuantity($productId, $date);

            if ($newQuantity < $reserved) {
                $errorMessage = "Cannot set Ready Stock to {$newQuantity}: {$reserved} box(es) are already reserved for Ready orders.";
                return;
            }

            $stock->update([
                'ready_quantity' => $newQuantity,
            ]);
        });

        if ($errorMessage !== null) {
            return redirect()->back()->with('error', $errorMessage);
        }

        return redirect()->back()->with('success', 'Ready stock updated.');
    }
}
