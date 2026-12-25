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
            'product_id' => 'required|exists:products,id',
            'quantity' => 'required|integer|min:1',
            'delivery_date' => 'required|date',
            'booking_type' => 'required',
        ]);

        $errorMessage = null;

        DB::transaction(function () use ($request, $order, $validated, &$errorMessage) {
            $item = OrderItem::whereKey($order->id)->lockForUpdate()->firstOrFail();

            $newProductId = (int) $validated['product_id'];
            $newQty = (int) $validated['quantity'];
            $newDate = Carbon::parse($validated['delivery_date'])->toDateString();
            $oldDate = Carbon::parse($item->delivery_date)->toDateString();

            $isReady = strtolower((string) $item->status) === 'ready';
            $reservationChanged =
                $newProductId !== (int) $item->product_id
                || $newDate !== $oldDate
                || $newQty > (int) $item->quantity;

            if ($isReady && $reservationChanged) {
                $stock = DailyProductionStock::lockStockRow($newProductId, $newDate);
                $onHand = (int) $stock->ready_quantity;
                $reserved = DailyProductionStock::reservedQuantity($newProductId, $newDate, $item->id);
                $available = max(0, $onHand - $reserved);

                if ($available < $newQty) {
                    $errorMessage = "Cannot update Ready order: need {$newQty}, but only {$available} available ({$onHand} in stock, {$reserved} reserved).";
                    return;
                }
            }

            $item->update([
                'product_id' => $newProductId,
                'quantity' => $newQty,
                'delivery_date' => $validated['delivery_date'],
                'booking_type' => $validated['booking_type'],
                'memo' => $request->memo,
            ]);
        });

        if ($errorMessage !== null) {
            return redirect()->back()->with('error', $errorMessage);
        }

        return redirect()->back()->with('success', 'Order has been updated.');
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
                } elseif ($remaining->every(fn ($item) => strtolower((string) $item->status) === 'completed')) {
                    $transaction->update(['status' => 'Complete']);
                } elseif ($remaining->contains(fn ($item) => in_array(strtolower((string) $item->status), ['completed', 'in-progress', 'ready'], true))) {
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
