<?php

namespace App\Http\Services;

use App\Models\Customer;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Illuminate\Support\Facades\DB;

class CustomerService
{
    public function getOrCreate($request)
    {
        $username = $request->username ?: ($request->name ?: 'customer-' . now()->timestamp);
        $customer = Customer::where('username', $username)->first();

        if ($customer == null) {
            $customer = Customer::create([
                'name' => $request->name ?? $username,
                'username' => $username,
                'address' => $request->address ?? '',
                'phone' => $request->phone ?? '',
                'source' => $request->source ?? 'Other',
            ]);
        }

        return $customer;
    }
}
