<?php

namespace App\Http\Controllers;

use App\Http\Resources\OrderItemResource;
use App\Http\Services\DailyOrderService;
use App\Models\DailyProductionStock;
use App\Models\Expense;
use App\Models\ExpenseItem;
use App\Models\OrderItem;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class DashboardController extends Controller
{
    public function __construct(
        private DailyOrderService $dailyOrderService,
    ) {
    }

    public function __invoke(Request $request)
    {
        // Fetch all order items for the calendar (no filtering)
        $orderItems = OrderItem::with(['product', 'transaction.customer'])
            ->get();

        $today = Carbon::today();
        $tomorrow = Carbon::tomorrow();

        $todayOrderItems = OrderItem::with('product')
            ->whereDate('delivery_date', $today)
            ->get();

        $tomorrowOrderItems = OrderItem::whereDate('delivery_date', $tomorrow)->get();

        $todayStocks = DailyProductionStock::whereDate('production_date', $today->toDateString())
            ->get()
            ->keyBy('product_id');

        $todaySales = (float) $this->dailyOrderService->getDailySales($today);

        $monthSales = (float) (DB::table('order_items')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->whereMonth('order_items.delivery_date', $today->month)
            ->whereYear('order_items.delivery_date', $today->year)
            ->select(DB::raw('SUM(order_items.quantity * products.price) as total_sales'))
            ->value('total_sales') ?? 0);

        $topProducts = DB::table('order_items')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->whereMonth('order_items.delivery_date', $today->month)
            ->whereYear('order_items.delivery_date', $today->year)
            ->groupBy('products.id', 'products.name')
            ->select('products.id as product_id', 'products.name as product_name', DB::raw('SUM(order_items.quantity) as total_quantity'))
            ->orderByDesc('total_quantity')
            ->limit(4)
            ->get();

        $bookingMix = [
            'staff_booked' => $todayOrderItems->where('booking_type', 'staff_booked')->sum('quantity'),
            'customer_booked' => $todayOrderItems->where('booking_type', 'customer_booked')->sum('quantity'),
            'pickup' => $todayOrderItems->where('booking_type', 'pickup')->sum('quantity'),
        ];

        $todayExpenses = (float) (Expense::whereDate('date', $today)->sum('price') ?? 0);
        $monthExpenses = (float) (Expense::whereYear('date', $today->year)
            ->whereMonth('date', $today->month)
            ->sum('price') ?? 0);
        $expenseItems = ExpenseItem::orderBy('name')->get(['id', 'name']);
        $recentExpenses = Expense::with('expenseItem')
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->limit(4)
            ->get();

        $dashboardCount = [
            'totalOrders' => $todayOrderItems->pluck('transaction_id')->unique()->count(),
            'totalBoxes' => $todayOrderItems->sum('quantity'),
            'completedBoxes' => $todayOrderItems->where('status', 'completed')->sum('quantity'),
            'urgentCount' => $todayOrderItems->where('is_urgent', true)->where('status', '!=', 'completed')->count(),
            'readyStockTotal' => $todayStocks->sum('ready_quantity'),
            'todaySales' => $todaySales,
            'monthSales' => $monthSales,
            'todayExpenses' => $todayExpenses,
            'monthExpenses' => $monthExpenses,
            'tomorrowOrders' => $tomorrowOrderItems->pluck('transaction_id')->unique()->count(),
            'tomorrowBoxes' => $tomorrowOrderItems->sum('quantity'),
            'tomorrowDate' => $tomorrow->toDateString(),
            'bookingMix' => $bookingMix,
            'topProducts' => $topProducts,
            'products' => $todayOrderItems
                ->groupBy('product_id')
                ->map(function ($items, $productId) use ($todayStocks) {
                    return [
                        'product_id' => $productId,
                        'product_name' => $items->first()->product->name,
                        'total_quantity' => $items->sum('quantity'),
                        'completed_quantity' => $items->where('status', 'completed')->sum('quantity'),
                        'ready_quantity' => $todayStocks[$productId]->ready_quantity ?? 0,
                    ];
                })
                ->values(),
        ];

        return inertia('dashboard', [
            'orderItems' => OrderItemResource::collection($orderItems), // for calendar
            'dashboardCount' => $dashboardCount, // for today's stats
            'dailyQuote' => $this->getDailyQuote($today),
            'expenseItems' => $expenseItems,
            'recentExpenses' => $recentExpenses,
        ]);
    }

    private function getDailyQuote(Carbon $today): array
    {
        return Cache::remember(
            'daily_verse_' . $today->toDateString(),
            $today->copy()->endOfDay(),
            function () use ($today) {
                try {
                    $response = Http::timeout(2)
                        ->acceptJson()
                        ->get('https://beta.ourmanna.com/api/v1/get?format=json&order=daily');

                    if ($response->successful()) {
                        $details = $response->json('verse.details');
                        if (! empty($details['text']) && ! empty($details['reference'])) {
                            return [
                                'text' => trim($details['text']),
                                'reference' => trim($details['reference']),
                            ];
                        }
                    }
                } catch (\Throwable) {
                    // Fall back to curated verses when offline or API times out
                }

                $fallbacks = [
                    ['text' => 'I can do all things through Christ who strengthens me.', 'reference' => 'Philippians 4:13'],
                    ['text' => 'Commit to the Lord whatever you do, and he will establish your plans.', 'reference' => 'Proverbs 16:3'],
                    ['text' => 'Let us not become weary in doing good, for at the proper time we will reap a harvest if we do not give up.', 'reference' => 'Galatians 6:9'],
                    ['text' => 'For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you, plans to give you hope and a future.', 'reference' => 'Jeremiah 29:11'],
                    ['text' => 'Be strong and courageous. Do not be afraid; do not be discouraged, for the Lord your God will be with you wherever you go.', 'reference' => 'Joshua 1:9'],
                    ['text' => 'Whatever you do, work at it with all your heart, as working for the Lord.', 'reference' => 'Colossians 3:23'],
                    ['text' => 'The Lord will open the heavens, the storehouse of his bounty, to bless all the work of your hands.', 'reference' => 'Deuteronomy 28:12'],
                ];

                return $fallbacks[$today->dayOfYear % count($fallbacks)];
            }
        );
    }
}
