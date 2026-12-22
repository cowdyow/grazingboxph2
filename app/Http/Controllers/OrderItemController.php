<?php

namespace App\Http\Controllers;

use App\Http\Resources\OrderItemResource;
use App\Models\DailyProductionStock;
use App\Models\OrderItem;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderItemController extends Controller
{
    public function show(OrderItem $order)
    {
        $order->load(['product', 'transaction']);

        return inertia('orders/show', [
            'order' => new OrderItemResource($order),
        ]);
    }

    public function update(Request $request, OrderItem $order)
    {
        $validated = $request->validate([
            'product_id' => 'required',
            'quantity' => 'required',
            'delivery_date' => 'required',
            'booking_type' => 'required',
        ]);

        $order->update([
            'product_id' => $request->product_id,
            'quantity' => $request->quantity,
            'delivery_date' => $request->delivery_date,
            'booking_type' => $request->booking_type,
            'memo' => $request->memo,
        ]);

        return redirecT()->back()->with('success', 'Order has been updated.');
    }

    public function destroy(OrderItem $order)
    {
        $transactionDeleted = false;

        DB::transaction(function () use ($order, &$transactionDeleted) {
            $transaction = $order->transaction;

            if (strtolower((string) $order->status) === 'completed') {
                $date = Carbon::parse($order->delivery_date)->toDateString();
                $stock = DailyProductionStock::firstOrCreate(
                    [
                        'product_id' => $order->product_id,
                        'production_date' => $date,
                    ],
                    ['ready_quantity' => 0]
                );
                $stock->increment('ready_quantity', $order->quantity);
            }

            $order->delete();

            if ($transaction) {
                $remaining = $transaction->orderItems()->get();
                if ($remaining->isEmpty()) {
                    $transaction->delete();
                    $transactionDeleted = true;
                } elseif ($remaining->every(fn ($item) => $item->status === 'completed')) {
                    $transaction->update(['status' => 'Complete']);
                } elseif ($remaining->contains(fn ($item) => $item->status === 'completed' || $item->status === 'in-progress')) {
                    $transaction->update(['status' => 'In-Progress']);
                } else {
                    $transaction->update(['status' => 'Pending']);
                }
            }
        });

        if ($transactionDeleted) {
            return redirect()
                ->back()
                ->with('success', 'Order item deleted and empty transaction removed.');
        }

        return redirect()
            ->back()
            ->with('success', 'Order item has been deleted.');
    }
}
