<?php

use App\Http\Controllers\AIAssistantController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ExpenseController;
use App\Http\Controllers\LalamoveRiderController;
use App\Http\Controllers\NewTransactionController;
use App\Http\Controllers\OrderItemController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProductionStockController;
use App\Http\Controllers\SalesController;
use App\Http\Controllers\TransactionController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return redirect()->route('login');
})->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)
        ->name('dashboard');

    Route::resource('products', ProductController::class);

    Route::resource('lalamove', LalamoveRiderController::class);

    Route::resource('transactions', TransactionController::class);

    Route::resource('transactions/orders', OrderItemController::class)->shallow();

    Route::resource('sales', SalesController::class);

    Route::resource('expenses', ExpenseController::class)->only(['index', 'store', 'update', 'destroy']);
    Route::post('/expense-items', [ExpenseController::class, 'storeItem'])->name('expense-items.store');
    Route::delete('/expense-items/{expenseItem}', [ExpenseController::class, 'destroyItem'])->name('expense-items.destroy');


    Route::post('/new-transaction', NewTransactionController::class)
        ->name('transaction.orders.store');

    Route::put('/lalamove/{orderItem}/status', [LalamoveRiderController::class, 'updateStatus'])->name('lalamove.updateStatus');
    Route::put('/lalamove/{orderItem}/urgent', [LalamoveRiderController::class, 'toggleUrgent'])->name('lalamove.toggleUrgent');

    Route::post('/production-stock', ProductionStockController::class)->name('production-stock.store');
   
    
});

require __DIR__ . '/settings.php';
require __DIR__ . '/auth.php';
