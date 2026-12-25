<?php

namespace App\Http\Controllers;

use App\Http\Resources\OrderItemResource;
use App\Http\Services\DailyOrderService;
use App\Models\DailyProductionStock;
use App\Models\LalamoveRider;
use App\Models\OrderItem;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LalamoveRiderController extends Controller
{
    protected $dailyOrderService;

    public function __construct(DailyOrderService $dailyOrderService)
    {
        $this->dailyOrderService = $dailyOrderService;
    }
    public function index(Request $request)
    {
        $filterDate = $request->date ? Carbon::parse($request->date) : Carbon::today();

        $dailySales = $this->dailyOrderService->getDailySales($filterDate);

        $search = trim((string) $request->input('search', ''));

        $allDayOrders = OrderItem::whereDate('delivery_date', $filterDate)
            ->with(['product'])
            ->get();

        $orders = OrderItem::whereDate('delivery_date', $filterDate)
            ->with(['transaction.customer', 'product', 'lalamove'])
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($outer) use ($search) {
                    $outer->whereHas('transaction.customer', function ($q) use ($search) {
                        $q->where('username', 'like', "%{$search}%")
                            ->orWhere('name', 'like', "%{$search}%")
                            ->orWhere('phone', 'like', "%{$search}%");
                    })->orWhereHas('transaction', function ($q) use ($search) {
                        $q->where('order_number', 'like', "%{$search}%");
                    });
                });
            })
            ->orderByRaw("CASE WHEN is_urgent = 1 AND status != 'completed' THEN 0 ELSE 1 END")
            ->orderBy('delivery_date')
            ->get();

        $stocks = DailyProductionStock::whereDate('production_date', $filterDate->toDateString())
            ->get()
            ->keyBy('product_id');

        $productCounts = $allDayOrders->groupBy('product_id')->map(function ($items, $productId) use ($stocks) {
            $productName = $items->first()->product->name ?? 'Unknown';
            $totalQuantity = (int) $items->sum('quantity');
            $completedQuantity = (int) $items->filter(fn ($i) => strtolower((string) $i->status) === 'completed')->sum('quantity');
            $reservedQuantity = (int) $items->filter(fn ($i) => strtolower((string) $i->status) === 'ready')->sum('quantity');
            $readyQuantity = (int) ($stocks[$productId]->ready_quantity ?? 0);
            $availableQuantity = max(0, $readyQuantity - $reservedQuantity);

            return [
                'product_id' => $productId,
                'product_name' => $productName,
                'total_quantity' => $totalQuantity,
                'completed_quantity' => $completedQuantity,
                'ready_quantity' => $readyQuantity,
                'reserved_quantity' => $reservedQuantity,
                'available_quantity' => $availableQuantity,
            ];
        })->values();

        return inertia('lalamove/index', [
            'orders' => OrderItemResource::collection($orders),
            'productCounts' => $productCounts,
            'date' => $filterDate->toDateString(),
            'dailySales' => $dailySales,
            'search' => $search,
        ]);
    }



    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }

    /**
     * Store a newly created resource in storage.
     */
    /* public function store(Request $request)
    {
        dd($request->all());
        $validated = $request->validate([
            'customer_name'  => 'nullable|string',
            'rider_name'     => 'nullable|string',
            'contact_no'     => 'nullable|string',
            'status'         => 'required|in:not_yet_started,preparing,ready,picked_up',
            'booking_type'   => 'nullable|in:pickup,customer_booked,staff_booked',
            'delivery_time'  => 'nullable|string',
            'memo'           => 'nullable|string',
            'product'           => 'nullable|string|max:255',
            'quantity'           => 'nullable',
        ]);

        LalamoveRider::create($validated);

        return redirect()->route('lalamove.index')
            ->with('success', 'Lalamove Rider has been added successfully.');
    } */


    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(string $id)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, OrderItem $lalamove)
    {
        $lalamove->lalamove()->updateOrCreate(
            [],
            [
                'rider_name' => $request->rider_name,
                'contact_no' => $request->contact_no,
                'memo' => $request->memo,
            ]
        );

        if ($request->status === 'picked_up') {
            $lalamove->update([
                'picked_up_at' => now(),
            ]);
        }

        return redirect()
            ->route('lalamove.index')
            ->with('success', 'Lalamove Rider has been updated');
    }


    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        //
    }

    public function updateStatus(Request $request, OrderItem $orderItem)
    {
        $validated = $request->validate([
            'status' => 'required|in:pending,in-progress,ready,completed',
        ]);

        $newStatus = strtolower($validated['status']);
        $errorMessage = null;

        DB::transaction(function () use ($orderItem, $newStatus, &$errorMessage) {
            $item = OrderItem::with('product')->whereKey($orderItem->id)->lockForUpdate()->firstOrFail();
            $oldStatus = strtolower((string) $item->status);

            if ($oldStatus === $newStatus) {
                return;
            }

            $qty = (int) $item->quantity;
            $date = Carbon::parse($item->delivery_date)->toDateString();
            $productName = $item->product->name ?? 'item';

            if ($newStatus === 'ready' && $oldStatus !== 'completed') {
                $stock = DailyProductionStock::lockStockRow((int) $item->product_id, $date);
                $onHand = (int) $stock->ready_quantity;
                $reserved = DailyProductionStock::reservedQuantity((int) $item->product_id, $date, $item->id);
                $available = max(0, $onHand - $reserved);

                if ($available < $qty) {
                    $errorMessage = "Cannot mark as Ready: need {$qty} {$productName}, but only {$available} available ({$onHand} in stock, {$reserved} reserved).";
                    return;
                }
            } elseif ($newStatus === 'completed') {
                $stock = DailyProductionStock::lockStockRow((int) $item->product_id, $date);
                $onHand = (int) $stock->ready_quantity;
                $reserved = DailyProductionStock::reservedQuantity((int) $item->product_id, $date, $item->id);
                $available = max(0, $onHand - $reserved);

                if ($oldStatus === 'ready') {
                    if ($onHand < $qty) {
                        $errorMessage = "Cannot mark as Completed: need {$qty} {$productName} in stock, but only {$onHand} on hand.";
                        return;
                    }
                } elseif ($available < $qty) {
                    $errorMessage = "Cannot mark as Completed: need {$qty} {$productName}, but only {$available} available ({$onHand} in stock, {$reserved} reserved).";
                    return;
                }
            }

            $updates = ['status' => $newStatus];
            if ($newStatus === 'completed') {
                $updates['picked_up_at'] = now();
            }

            $item->update($updates);

            // Sync parent transaction status
            $transaction = $item->transaction;
            if ($transaction) {
                $orderItems = $transaction->orderItems()->get();

                if ($orderItems->every(fn ($i) => strtolower((string) $i->status) === 'completed')) {
                    $transaction->update(['status' => 'Complete']);
                } elseif ($orderItems->contains(fn ($i) => in_array(strtolower((string) $i->status), ['completed', 'in-progress', 'ready'], true))) {
                    $transaction->update(['status' => 'In-Progress']);
                } else {
                    $transaction->update(['status' => 'Pending']);
                }
            }
        });

        if ($errorMessage !== null) {
            return redirect()
                ->back()
                ->with('error', $errorMessage);
        }

        return redirect()
            ->back()
            ->with('success', 'Order Status has been updated');
    }

    public function toggleUrgent(Request $request, OrderItem $orderItem)
    {
        $isUrgent = $request->has('is_urgent')
            ? $request->boolean('is_urgent')
            : ! $orderItem->is_urgent;

        $orderItem->update([
            'is_urgent' => $isUrgent,
        ]);

        return redirect()
            ->back()
            ->with('success', $isUrgent ? 'Order marked as urgent.' : 'Urgent flag removed.');
    }
}
