import AddOrder from '@/components/dashboard/add-order';
import OrderDetails from '@/components/dashboard/order-details';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import conversations from '@/routes/api/conversations';
import lalamove from '@/routes/lalamove';
import { type BreadcrumbItem } from '@/types';
import { OrderItemTypes } from '@/types/order_items';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/timegrid';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Bot,
    CalendarClock,
    CalendarDays,
    Package,
    PackageCheck,
    PhilippinePeso,
    PlusIcon,
    Receipt,
    Sparkles,
    TrendingUp,
    Truck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { route } from 'ziggy-js';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard().url,
    },
];

type Product = {
    product_id: number;
    product_name: string;
    total_quantity: number;
    completed_quantity?: number;
    ready_quantity?: number;
};

type TopProduct = {
    product_id: number;
    product_name: string;
    total_quantity: number;
};

type ExpenseItemOption = {
    id: number;
    name: string;
};

type RecentExpense = {
    id: number;
    price: number;
    date: string;
    expense_item?: ExpenseItemOption;
};

type Props = {
    orderItems: {
        data: OrderItemTypes[];
    };
    dashboardCount: {
        totalOrders: number;
        totalBoxes: number;
        completedBoxes: number;
        urgentCount: number;
        readyStockTotal: number;
        todaySales: number;
        monthSales: number;
        todayExpenses?: number;
        monthExpenses?: number;
        tomorrowOrders: number;
        tomorrowBoxes: number;
        tomorrowDate: string;
        bookingMix: {
            staff_booked: number;
            customer_booked: number;
            pickup: number;
        };
        topProducts: TopProduct[];
        products: Product[];
    };
    dailyQuote?: {
        text: string;
        reference: string;
    };
    expenseItems?: ExpenseItemOption[];
    recentExpenses?: RecentExpense[];
};

function getEventColors(item: OrderItemTypes) {
    if (item.is_urgent && item.status !== 'completed') {
        return {
            backgroundColor: '#7a271a',
            borderColor: '#5f1c12',
            textColor: '#FFFDF8',
        };
    }

    switch (item.status) {
        case 'completed':
            return {
                backgroundColor: '#4a2c20',
                borderColor: '#230d0b',
                textColor: '#FFFDF8',
            };
        case 'ready':
            return {
                backgroundColor: '#8b4d2e',
                borderColor: '#6b381f',
                textColor: '#FFFDF8',
            };
        case 'in-progress':
            return {
                backgroundColor: '#b37336',
                borderColor: '#8f5925',
                textColor: '#FFFDF8',
            };
        default:
            return {
                backgroundColor: '#cbb092',
                borderColor: '#ab8e6f',
                textColor: '#230d0b',
            };
    }
}

const topProductColors = [
    'bg-roast',
    'bg-cinnamon',
    'bg-caramel',
    'bg-walnut',
];

export default function Dashboard({
    orderItems,
    dashboardCount,
    dailyQuote,
    expenseItems = [],
    recentExpenses = [],
}: Props) {
    const [selectedOrder, setSelectedOrder] = useState<OrderItemTypes | null>(
        null,
    );
    const [open, setOpen] = useState(false);
    const [expenseOpen, setExpenseOpen] = useState(false);

    const todayStr = new Date().toISOString().slice(0, 10);
    const expenseForm = useForm({
        expense_item_id: expenseItems[0]?.id?.toString() ?? '',
        price: '',
        date: todayStr,
    });

    const openQuickExpense = () => {
        expenseForm.setData({
            expense_item_id: expenseItems[0]?.id?.toString() ?? '',
            price: '',
            date: todayStr,
        });
        expenseForm.clearErrors();
        setExpenseOpen(true);
    };

    const submitQuickExpense = (e: React.FormEvent) => {
        e.preventDefault();
        expenseForm.post('/expenses', {
            preserveScroll: true,
            onSuccess: () => {
                setExpenseOpen(false);
                expenseForm.reset();
            },
        });
    };

    const events = useMemo(
        () =>
            orderItems.data.map((item) => ({
                id: String(item.id),
                title: `${item.quantity}× ${item.product_name}`,
                date: item.delivery_date,
                ...getEventColors(item),
            })),
        [orderItems.data],
    );

    const completionPct =
        dashboardCount.totalBoxes > 0
            ? Math.min(
                  100,
                  Math.round(
                      (dashboardCount.completedBoxes /
                          dashboardCount.totalBoxes) *
                          100,
                  ),
              )
            : 0;

    const maxTopQty = Math.max(
        1,
        ...(dashboardCount.topProducts?.map((p) => Number(p.total_quantity)) ?? [
            1,
        ]),
    );

    const hour = new Date().getHours();
    const greeting =
        hour < 12
            ? 'Good Morning'
            : hour < 18
              ? 'Good Afternoon'
              : 'Good Evening';

    const todayFormatted = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />

            <div className="space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 rounded-2xl border border-l-4 border-l-roast bg-card p-6 shadow-md">
                    <div className="space-y-2.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-roast/10 text-roast dark:text-[#e6cfbc]">
                                <Sparkles className="h-5 w-5" />
                            </div>
                            <h1 className="text-2xl font-bold tracking-tight">
                                {greeting}
                            </h1>
                            <Badge
                                variant="secondary"
                                className="gap-1.5 font-medium"
                            >
                                <CalendarDays className="h-3.5 w-3.5 text-cinnamon" />
                                {todayFormatted}
                            </Badge>
                        </div>
                        {dailyQuote && (
                            <blockquote className="border-l-2 border-cinnamon/50 pl-3 text-sm italic text-muted-foreground">
                                &ldquo;{dailyQuote.text}&rdquo;{' '}
                                <span className="font-semibold not-italic text-foreground">
                                    &mdash; {dailyQuote.reference}
                                </span>
                            </blockquote>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button variant="outline" asChild>
                            <Link href={conversations.index().url}>
                                <Bot className="mr-2 h-4 w-4 text-cinnamon" />
                                AI Chat
                            </Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={lalamove.index().url}>
                                Daily Orders
                                <ArrowUpRight className="ml-1.5 h-4 w-4" />
                            </Link>
                        </Button>
                        <AddOrder />
                    </div>
                </div>

                {/* 4 Subtle KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {/* Today's & Monthly Sales */}
                    <Card className="border-t-4 border-t-roast bg-card shadow-sm">
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Today&apos;s Sales
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-roast/10 text-roast dark:text-[#e6cfbc]">
                                    <PhilippinePeso className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold tracking-tight text-roast dark:text-[#e6cfbc]">
                                ₱{Number(dashboardCount.todaySales).toLocaleString()}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <TrendingUp className="h-3.5 w-3.5 text-cinnamon" />
                                <span>
                                    This Month:{' '}
                                    <strong className="text-foreground">
                                        ₱
                                        {Number(
                                            dashboardCount.monthSales,
                                        ).toLocaleString()}
                                    </strong>
                                </span>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Today's Boxes & Completion */}
                    <Card className="border-t-4 border-t-walnut bg-card shadow-sm">
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Today&apos;s Fulfillment
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-walnut/10 text-walnut dark:text-[#dec7b6]">
                                    <PackageCheck className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="text-3xl font-bold tracking-tight">
                                    {dashboardCount.completedBoxes} /{' '}
                                    {dashboardCount.totalBoxes}
                                </span>
                                <span className="text-xs font-medium text-muted-foreground">
                                    boxes ({completionPct}%)
                                </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                    className="h-full rounded-full bg-walnut transition-all"
                                    style={{ width: `${completionPct}%` }}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Tomorrow's Prep */}
                    <Card
                        onClick={() =>
                            router.get(route('lalamove.index'), {
                                date: dashboardCount.tomorrowDate,
                            })
                        }
                        className="cursor-pointer border-t-4 border-t-cinnamon bg-card shadow-sm transition hover:bg-muted/30"
                    >
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Tomorrow&apos;s Prep
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cinnamon/10 text-cinnamon dark:text-[#e6bf9f]">
                                    <CalendarClock className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold tracking-tight text-cinnamon dark:text-[#e6bf9f]">
                                {dashboardCount.tomorrowBoxes} Boxes
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                    {dashboardCount.tomorrowOrders}{' '}
                                    {dashboardCount.tomorrowOrders === 1
                                        ? 'order'
                                        : 'orders'}{' '}
                                    scheduled
                                </span>
                                <span className="font-medium text-cinnamon">
                                    View &rarr;
                                </span>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Urgent & Ready Stock */}
                    <Card
                        className={`border-t-4 bg-card shadow-sm ${
                            dashboardCount.urgentCount > 0
                                ? 'border-t-mahogany'
                                : 'border-t-caramel'
                        }`}
                    >
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span
                                    className={`text-xs font-semibold uppercase tracking-wider ${
                                        dashboardCount.urgentCount > 0
                                            ? 'text-mahogany dark:text-[#e6a496]'
                                            : 'text-caramel dark:text-[#efc492]'
                                    }`}
                                >
                                    Priority &amp; Ready Stock
                                </span>
                                <div
                                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                                        dashboardCount.urgentCount > 0
                                            ? 'bg-mahogany/15 text-mahogany'
                                            : 'bg-caramel/15 text-caramel'
                                    }`}
                                >
                                    <AlertTriangle className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="flex items-baseline gap-3">
                                <span
                                    className={`text-3xl font-bold tracking-tight ${
                                        dashboardCount.urgentCount > 0
                                            ? 'text-mahogany dark:text-[#e6a496]'
                                            : ''
                                    }`}
                                >
                                    {dashboardCount.urgentCount} Urgent
                                </span>
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Ready on table today:{' '}
                                <strong className="text-cinnamon dark:text-[#e6bf9f]">
                                    {dashboardCount.readyStockTotal} boxes
                                </strong>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Today's Product Breakdown, Monthly Insights & Expenses (1 Row) */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Today's Orders by Product */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-3">
                            <div>
                                <CardTitle className="text-base font-semibold">
                                    Today&apos;s Product Breakdown
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    {dashboardCount.totalOrders}{' '}
                                    {dashboardCount.totalOrders === 1
                                        ? 'order'
                                        : 'orders'}{' '}
                                    &bull; Ordered vs. Ready
                                </p>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={lalamove.index().url}>
                                    Stock
                                    <ArrowUpRight className="ml-1 h-4 w-4" />
                                </Link>
                            </Button>
                        </CardHeader>

                        <CardContent>
                            {dashboardCount.products.length === 0 ? (
                                <div className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
                                    No boxes scheduled for delivery today.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {dashboardCount.products.map((product) => {
                                        const completed =
                                            product.completed_quantity ?? 0;
                                        const ready =
                                            product.ready_quantity ?? 0;
                                        const isDone =
                                            completed >= product.total_quantity;

                                        return (
                                            <div
                                                key={product.product_id}
                                                className={`rounded-xl border p-3 transition ${
                                                    isDone
                                                        ? 'border-roast/40 bg-roast/10'
                                                        : 'bg-muted/30 hover:bg-muted/50'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="truncate font-semibold text-xs">
                                                        {product.product_name}
                                                    </span>
                                                    <Badge
                                                        variant={
                                                            isDone
                                                                ? 'default'
                                                                : 'secondary'
                                                        }
                                                        className={
                                                            isDone
                                                                ? 'bg-roast text-ivory'
                                                                : ''
                                                        }
                                                    >
                                                        {completed}/
                                                        {product.total_quantity}
                                                    </Badge>
                                                </div>
                                                <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                                                    <span>
                                                        Ready:{' '}
                                                        <strong className="text-cinnamon dark:text-[#e6bf9f]">
                                                            {ready}
                                                        </strong>
                                                    </span>
                                                    <span>
                                                        Left:{' '}
                                                        <strong>
                                                            {Math.max(
                                                                0,
                                                                product.total_quantity -
                                                                    completed,
                                                            )}
                                                        </strong>
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Business Insights */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base font-semibold">
                                Monthly &amp; Delivery Insights
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {/* Top Products This Month */}
                            <div className="space-y-2.5">
                                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Top Products This Month
                                </div>
                                {!dashboardCount.topProducts ||
                                dashboardCount.topProducts.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">
                                        No orders recorded this month yet.
                                    </p>
                                ) : (
                                    dashboardCount.topProducts.map((p, idx) => {
                                        const pct = Math.round(
                                            (Number(p.total_quantity) /
                                                maxTopQty) *
                                                100,
                                        );
                                        return (
                                            <div
                                                key={p.product_id}
                                                className="space-y-1"
                                            >
                                                <div className="flex justify-between text-xs">
                                                    <span className="font-medium truncate">
                                                        {p.product_name}
                                                    </span>
                                                    <span className="font-semibold">
                                                        {p.total_quantity} boxes
                                                    </span>
                                                </div>
                                                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                    <div
                                                        className={`h-full rounded-full ${
                                                            topProductColors[
                                                                idx %
                                                                    topProductColors.length
                                                            ]
                                                        }`}
                                                        style={{
                                                            width: `${pct}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* Today's Delivery Mix */}
                            <div className="space-y-2 border-t pt-4">
                                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    <Truck className="h-3.5 w-3.5" />
                                    <span>Today&apos;s Delivery Mix</span>
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-center">
                                    <div className="rounded-lg bg-roast/10 p-2">
                                        <div className="text-sm font-bold text-roast dark:text-[#e6cfbc]">
                                            {
                                                dashboardCount.bookingMix
                                                    .staff_booked
                                            }
                                        </div>
                                        <div className="text-[10px] text-muted-foreground">
                                            We Book
                                        </div>
                                    </div>
                                    <div className="rounded-lg bg-cinnamon/12 p-2">
                                        <div className="text-sm font-bold text-cinnamon dark:text-[#e6bf9f]">
                                            {
                                                dashboardCount.bookingMix
                                                    .customer_booked
                                            }
                                        </div>
                                        <div className="text-[10px] text-muted-foreground">
                                            Customer
                                        </div>
                                    </div>
                                    <div className="rounded-lg bg-caramel/12 p-2">
                                        <div className="text-sm font-bold text-caramel dark:text-[#efc492]">
                                            {dashboardCount.bookingMix.pickup}
                                        </div>
                                        <div className="text-[10px] text-muted-foreground">
                                            Pick Up
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    {/* Expenses Overview & Quick Log Card */}
                    <Card className="flex flex-col justify-between border-t-4 border-t-mahogany bg-card shadow-sm">
                        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                            <div className="flex items-center gap-2">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-mahogany/10 text-mahogany dark:text-[#e6a496]">
                                    <Receipt className="h-4 w-4" />
                                </div>
                                <div>
                                    <CardTitle className="text-base font-semibold">
                                        Expenses
                                    </CardTitle>
                                    <p className="text-[11px] text-muted-foreground">
                                        Today:{' '}
                                        <strong className="text-mahogany dark:text-[#e6a496]">
                                            ₱
                                            {Number(
                                                dashboardCount.todayExpenses ??
                                                    0,
                                            ).toLocaleString()}
                                        </strong>{' '}
                                        &bull; Mo:{' '}
                                        <strong className="text-foreground">
                                            ₱
                                            {Number(
                                                dashboardCount.monthExpenses ??
                                                    0,
                                            ).toLocaleString()}
                                        </strong>
                                    </p>
                                </div>
                            </div>
                            <Button
                                type="button"
                                size="sm"
                                className="h-7 px-2.5 text-xs"
                                onClick={openQuickExpense}
                            >
                                <PlusIcon className="mr-1 h-3.5 w-3.5" />
                                Log
                            </Button>
                        </CardHeader>

                        <CardContent className="space-y-2.5">
                            {recentExpenses.length === 0 ? (
                                <div className="rounded-xl border border-dashed py-6 text-center text-xs text-muted-foreground">
                                    No expenses logged yet.
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    {recentExpenses.slice(0, 3).map((exp) => (
                                        <div
                                            key={exp.id}
                                            className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-1.5 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <span className="truncate font-medium">
                                                    {exp.expense_item?.name ??
                                                        'Expense'}
                                                </span>
                                                <span className="ml-1.5 text-[10px] text-muted-foreground">
                                                    {new Date(
                                                        `${exp.date.slice(0, 10)}T00:00:00`,
                                                    ).toLocaleDateString(
                                                        'en-US',
                                                        {
                                                            month: 'short',
                                                            day: 'numeric',
                                                        },
                                                    )}
                                                </span>
                                            </div>
                                            <span className="ml-2 shrink-0 font-bold text-mahogany dark:text-[#e6a496]">
                                                ₱
                                                {Number(
                                                    exp.price,
                                                ).toLocaleString()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <Button
                                variant="outline"
                                size="sm"
                                className="w-full h-8 text-xs"
                                asChild
                            >
                                <Link href="/expenses">
                                    View All Expenses
                                    <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                </div>

                {/* Delivery Calendar */}
                <Card className="overflow-hidden shadow-sm">
                    <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-4">
                        <div className="flex items-center gap-2.5">
                            <Package className="h-5 w-5 text-cinnamon" />
                            <div>
                                <CardTitle className="text-lg font-bold">
                                    Delivery Calendar
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Click any date to open Daily Orders, or
                                    click an event for details.
                                </p>
                            </div>
                        </div>

                        {/* Status Legend */}
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-[#cbb092]" />
                                Pending
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-[#b37336]" />
                                Preparing
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-cinnamon" />
                                Ready
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-roast" />
                                Completed
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-mahogany" />
                                Urgent
                            </span>
                        </div>
                    </CardHeader>

                    <CardContent className="p-4">
                        <FullCalendar
                            plugins={[
                                dayGridPlugin,
                                timeGridPlugin,
                                interactionPlugin,
                            ]}
                            initialView="dayGridMonth"
                            headerToolbar={{
                                left: 'prev,next today',
                                center: 'title',
                                right: 'dayGridMonth,timeGridWeek',
                            }}
                            events={events}
                            height="auto"
                            dateClick={(info) => {
                                const clickedDate = info.dateStr;
                                router.get(
                                    route('lalamove.index'),
                                    { date: clickedDate },
                                    {
                                        preserveState: true,
                                        replace: true,
                                    },
                                );
                            }}
                            eventClick={(info) => {
                                const orderId = Number(info.event.id);
                                const order = orderItems.data.find(
                                    (item) => item.id === orderId,
                                );
                                if (!order) return;

                                setSelectedOrder(order);
                                setOpen(true);
                            }}
                        />
                    </CardContent>
                </Card>

                <OrderDetails
                    open={open}
                    onOpenChange={setOpen}
                    order={selectedOrder}
                />

                {/* Quick Log Expense Modal */}
                <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Quick Log Expense</DialogTitle>
                            <DialogDescription>
                                Record an expense without leaving the dashboard.
                            </DialogDescription>
                        </DialogHeader>

                        <form
                            onSubmit={submitQuickExpense}
                            className="space-y-4"
                        >
                            <div className="space-y-1.5">
                                <Label required>Expense Name</Label>
                                <Select
                                    value={expenseForm.data.expense_item_id}
                                    onValueChange={(val) =>
                                        expenseForm.setData(
                                            'expense_item_id',
                                            val,
                                        )
                                    }
                                >
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder="Select expense name" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {expenseItems.map((item) => (
                                            <SelectItem
                                                key={item.id}
                                                value={String(item.id)}
                                            >
                                                {item.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {expenseItems.length === 0 && (
                                    <p className="text-xs text-caramel">
                                        No expense names yet.{' '}
                                        <Link
                                            href="/expenses"
                                            className="underline"
                                        >
                                            Add one on the Expenses page
                                        </Link>
                                        .
                                    </p>
                                )}
                                {expenseForm.errors.expense_item_id && (
                                    <p className="text-xs text-mahogany">
                                        {expenseForm.errors.expense_item_id}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label required>Price (PHP)</Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    min={0}
                                    placeholder="e.g. 5000"
                                    value={expenseForm.data.price}
                                    onChange={(e) =>
                                        expenseForm.setData(
                                            'price',
                                            e.target.value,
                                        )
                                    }
                                />
                                {expenseForm.errors.price && (
                                    <p className="text-xs text-mahogany">
                                        {expenseForm.errors.price}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label required>Date</Label>
                                <Input
                                    type="date"
                                    value={expenseForm.data.date}
                                    onChange={(e) =>
                                        expenseForm.setData(
                                            'date',
                                            e.target.value,
                                        )
                                    }
                                />
                                {expenseForm.errors.date && (
                                    <p className="text-xs text-mahogany">
                                        {expenseForm.errors.date}
                                    </p>
                                )}
                            </div>

                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setExpenseOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={expenseForm.processing}
                                >
                                    {expenseForm.processing
                                        ? 'Saving...'
                                        : 'Save Expense'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
