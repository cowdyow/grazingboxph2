<?php

namespace App\Http\Controllers;

use App\Http\Resources\TransactionResource;
use App\Models\DailyProductionStock;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TransactionController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $month = $request->query('month', now()->format('Y-m')); // expected format: YYYY-MM

        $transactions = Transaction::with(['customer', 'orderItems.product'])
            ->when($month, function ($query, $month) {
                $query->whereMonth('created_at', '=', date('m', strtotime($month)))
                    ->whereYear('created_at', '=', date('Y', strtotime($month)));
            })
            ->latest('id')
            ->get();

        return inertia('transaction/index', [
            'transactions' => TransactionResource::collection($transactions),
            'selectedMonth' => $month,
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
    public function store(Request $request)
    {
        //
    }

    /**
     * Display the specified resource.
     */
    public function show(Transaction $transaction)
    {
        $transaction->load(['orderItems.product', 'customer']);

        return inertia('transaction/show', [
            'transaction' => new TransactionResource($transaction)
        ]);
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
    public function update(Request $request, string $id)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Transaction $transaction)
    {
        DB::transaction(function () use ($transaction) {
            foreach ($transaction->orderItems as $item) {
                if (strtolower((string) $item->status) === 'completed') {
                    $date = Carbon::parse($item->delivery_date)->toDateString();
                    $stock = DailyProductionStock::firstOrCreate(
                        [
                            'product_id' => $item->product_id,
                            'production_date' => $date,
                        ],
                        ['ready_quantity' => 0]
                    );
                    $stock->increment('ready_quantity', $item->quantity);
                }
            }

            $transaction->orderItems()->delete();
            $transaction->delete();
        });

        return redirect()
            ->route('transactions.index')
            ->with('success', 'Transaction has been deleted.');
    }
}
