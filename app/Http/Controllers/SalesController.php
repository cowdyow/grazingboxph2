<?php

namespace App\Http\Controllers;

use App\Models\Expense;
use App\Models\OrderItem;
use App\Models\Product;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SalesController extends Controller
{
    public function index(Request $request)
    {
        $month = (int) $request->query('month', now()->month);
        $year = (int) $request->query('year', now()->year);
        $selectedDate = Carbon::createFromDate($year, $month, 1);
        $daysInMonth = $selectedDate->daysInMonth;
        $prevDate = $selectedDate->copy()->subMonth();

        // Aggregate quantities per product per day
        $orderItems = OrderItem::join('products', 'order_items.product_id', '=', 'products.id')
            ->select(
                'order_items.product_id',
                DB::raw('DAY(order_items.delivery_date) as day'),
                DB::raw('SUM(order_items.quantity) as total_quantity'),
                DB::raw('SUM(order_items.quantity * products.price) as total_amount')
            )
            ->whereYear('order_items.delivery_date', $year)
            ->whereMonth('order_items.delivery_date', $month)
            ->groupBy('order_items.product_id', DB::raw('DAY(order_items.delivery_date)'))
            ->get();

        $prevMonthRevenue = (float) (OrderItem::join('products', 'order_items.product_id', '=', 'products.id')
            ->whereYear('order_items.delivery_date', $prevDate->year)
            ->whereMonth('order_items.delivery_date', $prevDate->month)
            ->select(DB::raw('SUM(order_items.quantity * products.price) as total_amount'))
            ->value('total_amount') ?? 0);

        $dailyExpenseRows = Expense::select(
            DB::raw('DAY(date) as day'),
            DB::raw('SUM(price) as total_amount')
        )
            ->whereYear('date', $year)
            ->whereMonth('date', $month)
            ->groupBy(DB::raw('DAY(date)'))
            ->get();

        $expenseData = array_fill(1, $daysInMonth, 0.0);
        foreach ($dailyExpenseRows as $row) {
            $day = (int) $row->day;
            if ($day >= 1 && $day <= $daysInMonth) {
                $expenseData[$day] = (float) $row->total_amount;
            }
        }

        $prevMonthExpenses = (float) (Expense::whereYear('date', $prevDate->year)
            ->whereMonth('date', $prevDate->month)
            ->sum('price') ?? 0);

        $topExpenses = Expense::join('expense_items', 'expenses.expense_item_id', '=', 'expense_items.id')
            ->whereYear('expenses.date', $year)
            ->whereMonth('expenses.date', $month)
            ->groupBy('expense_items.id', 'expense_items.name')
            ->select('expense_items.name as name', DB::raw('SUM(expenses.price) as total'))
            ->orderByDesc('total')
            ->limit(5)
            ->get();

        $products = Product::all();

        $salesData = [];
        $productTotals = [];
        foreach ($products as $product) {
            $salesData[$product->name] = array_fill(1, $daysInMonth, 0);
            $productTotals[$product->name] = [
                'product_name' => $product->name,
                'quantity' => 0,
                'revenue' => 0.0,
            ];
        }

        $amountData = array_fill(1, $daysInMonth, 0);

        foreach ($orderItems as $item) {
            $product = $products->firstWhere('id', $item->product_id);
            if (! $product) {
                continue;
            }

            $productName = $product->name;
            $day = (int) $item->day;
            if ($day < 1 || $day > $daysInMonth) {
                continue;
            }

            $qty = (int) $item->total_quantity;
            $amt = (float) $item->total_amount;

            $salesData[$productName][$day] = $qty;
            $amountData[$day] += $amt;

            $productTotals[$productName]['quantity'] += $qty;
            $productTotals[$productName]['revenue'] += $amt;
        }

        $productBreakdown = collect($productTotals)
            ->filter(fn ($p) => $p['quantity'] > 0)
            ->sortByDesc('revenue')
            ->values();

        return inertia('sales/index', [
            'salesData' => $salesData,
            'amountData' => $amountData,
            'expenseData' => $expenseData,
            'daysInMonth' => $daysInMonth,
            'selectedMonth' => $month,
            'selectedYear' => $year,
            'prevMonthRevenue' => $prevMonthRevenue,
            'prevMonthExpenses' => $prevMonthExpenses,
            'productBreakdown' => $productBreakdown,
            'topExpenses' => $topExpenses,
        ]);
    }
}
