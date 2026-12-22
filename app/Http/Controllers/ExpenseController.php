<?php

namespace App\Http\Controllers;

use App\Models\Expense;
use App\Models\ExpenseItem;
use Carbon\Carbon;
use Illuminate\Http\Request;

class ExpenseController extends Controller
{
    public function index(Request $request)
    {
        $month = $request->query('month', now()->format('Y-m'));
        $parsed = Carbon::createFromFormat('Y-m', $month) ?: now();

        $expenses = Expense::with('expenseItem')
            ->whereYear('date', $parsed->year)
            ->whereMonth('date', $parsed->month)
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->get();

        $expenseItems = ExpenseItem::orderBy('name')->get();

        $totalExpenses = (float) $expenses->sum('price');

        $breakdown = $expenses
            ->groupBy('expense_item_id')
            ->map(function ($items) {
                $first = $items->first();
                return [
                    'expense_item_id' => $first->expense_item_id,
                    'name' => $first->expenseItem?->name ?? 'Unknown',
                    'total' => (float) $items->sum('price'),
                    'count' => $items->count(),
                ];
            })
            ->sortByDesc('total')
            ->values();

        return inertia('expenses/index', [
            'expenses' => $expenses,
            'expenseItems' => $expenseItems,
            'selectedMonth' => $parsed->format('Y-m'),
            'totalExpenses' => $totalExpenses,
            'breakdown' => $breakdown,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'expense_item_id' => 'required|exists:expense_items,id',
            'price' => 'required|numeric|min:0',
            'date' => 'required|date',
        ]);

        Expense::create($validated);

        return redirect()->back()->with('success', 'Expense logged successfully.');
    }

    public function update(Request $request, Expense $expense)
    {
        $validated = $request->validate([
            'expense_item_id' => 'required|exists:expense_items,id',
            'price' => 'required|numeric|min:0',
            'date' => 'required|date',
        ]);

        $expense->update($validated);

        return redirect()->back()->with('success', 'Expense updated successfully.');
    }

    public function destroy(Expense $expense)
    {
        $expense->delete();

        return redirect()->back()->with('success', 'Expense deleted.');
    }

    public function storeItem(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:expense_items,name',
        ]);

        ExpenseItem::create([
            'name' => trim($validated['name']),
        ]);

        return redirect()->back()->with('success', 'Expense name added.');
    }

    public function destroyItem(ExpenseItem $expenseItem)
    {
        $expenseItem->delete();

        return redirect()->back()->with('success', 'Expense name deleted.');
    }
}
