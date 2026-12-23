<?php

use App\Http\Controllers\AIAssistantController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\API\SearchCustomerController;
use App\Http\Controllers\OrderFormParserController;
use App\Http\Controllers\ProductController;
use App\Models\Customer;
use App\Models\Product;
use Illuminate\Support\Facades\Route;

Route::name('api.')->group(function () {

    Route::post('/customer/search', SearchCustomerController::class)
        ->name('customer.search');

    Route::get('/products', function () {
        return Product::orderBy('name')->get();
    });

    Route::get('/customers', function () {
        return Customer::get();
    });


    Route::post('/orders/parse', OrderFormParserController::class);


    /*
    |--------------------------------------------------------------------------
    | AI Chat
    |--------------------------------------------------------------------------
    */

    // Get all conversations
    Route::get('/conversations', [ChatController::class, 'index'])
        ->middleware('web')
        ->name('conversations.index');
    // Create a new conversation
    Route::post('/conversations', [
        ChatController::class,
        'store',
    ])->middleware('web')->name('conversations.store');

    // Load a conversation and its messages
    Route::get('/conversations/{conversation}', [
        ChatController::class,
        'show',
    ])->middleware('web')->name('conversations.show');

    // Send a message to a conversation
    Route::post('/conversations/{conversation}/messages', [
        ChatController::class,
        'message',
    ])->middleware('web')->name('conversations.messages.store');

    // Delete a conversation
    Route::delete('/conversations/{conversation}', [
        ChatController::class,
        'destroy',
    ])->middleware('web')->name('conversations.destroy');
});