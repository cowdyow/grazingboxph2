import { BookingTypeBadge } from "@/components/custom/booking-type-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import AppLayout from "@/layouts/app-layout";
import { dashboard } from "@/routes";
import transactions from "@/routes/transactions";
import { BreadcrumbItem } from "@/types";
import { OrderItemTypes } from "@/types/order_items";
import { Head, Link, router } from "@inertiajs/react";
import {
    AlertTriangle,
    CalendarIcon,
    ChevronLeft,
    ChevronRight,
    Clock,
    ExternalLink,
    MapPin,
    Minus,
    PackageCheck,
    PhilippinePeso,
    Plus,
    Search,
    StickyNote,
    X,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { route } from "ziggy-js";
import CustomerDetail from "./components/customer-detail";
import EditLalamoveRider from "./components/edit-rider";
import PrepFlow from "./components/prep-flow";

type ProductCount = {
    product_id: number;
    product_name: string;
    total_quantity: number;
    completed_quantity: number;
    ready_quantity: number;
};

type Props = {
    orders: {
        data: OrderItemTypes[];
    };
    productCounts: ProductCount[];
    date: string;
    dailySales: string;
    search?: string;
};

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: "Dashboard",
        href: dashboard().url,
    },
    {
        title: "Daily Orders",
        href: "/lalamove",
    },
];

const statusMap: Record<string, { label: string; className: string }> = {
    pending: {
        label: "Not Yet Started",
        className:
            "bg-zinc-100 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700",
    },
    "in-progress": {
        label: "Preparing",
        className:
            "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40",
    },
    ready: {
        label: "Ready",
        className:
            "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/40",
    },
    completed: {
        label: "Completed",
        className:
            "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40",
    },
};

type StatusFilter = "all" | "urgent" | "pending" | "in-progress" | "ready" | "completed";

function shiftDate(dateStr: string, days: number): string {
    const d = new Date(`${dateStr}T00:00:00`);
    d.setDate(d.getDate() + days);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

const LalamovePage: React.FC<Props> = ({
    orders,
    productCounts,
    date,
    dailySales,
    search: initialSearch = "",
}) => {
    const [search, setSearch] = useState(initialSearch);
    const [selectedDate, setSelectedDate] = useState<string>(date.slice(0, 10));
    const [stockInputs, setStockInputs] = useState<Record<number, number>>({});
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
    const [selectedTime, setSelectedTime] = useState<string | null>(null);

    useEffect(() => {
        setSearch(initialSearch);
    }, [initialSearch]);

    useEffect(() => {
        setSelectedDate(date.slice(0, 10));
        setSelectedTime(null);
    }, [date]);

    useEffect(() => {
        const next: Record<number, number> = {};
        productCounts.forEach((p) => {
            next[p.product_id] = p.ready_quantity ?? 0;
        });
        setStockInputs(next);
    }, [productCounts]);

    const navigateDate = (nextDate: string) => {
        if (!nextDate) return;
        setSelectedDate(nextDate);
        router.get(
            route("lalamove.index"),
            { date: nextDate, search: search.trim() },
            { preserveState: true, replace: true },
        );
    };

    const saveReadyStock = (productId: number, quantity: number) => {
        const safeQty = Math.max(0, Math.floor(quantity || 0));
        setStockInputs((prev) => ({ ...prev, [productId]: safeQty }));
        router.post(
            "/production-stock",
            {
                product_id: productId,
                production_date: selectedDate,
                ready_quantity: safeQty,
            },
            { preserveScroll: true },
        );
    };

    const toggleUrgent = (item: OrderItemTypes) => {
        router.put(
            `/lalamove/${item.id}/urgent`,
            { is_urgent: !item.is_urgent },
            { preserveScroll: true },
        );
    };

    const readyStockByProduct = useMemo(
        () =>
            Object.fromEntries(
                productCounts.map((p) => [
                    p.product_id,
                    stockInputs[p.product_id] ?? p.ready_quantity ?? 0,
                ]),
            ),
        [productCounts, stockInputs],
    );

    const handleSearch = (value = search) => {
        router.get(
            route("lalamove.index"),
            { search: value.trim(), date: selectedDate },
            { preserveState: true, replace: true },
        );
    };

    const handleReset = () => {
        setSearch("");
        router.get(
            route("lalamove.index"),
            { date: selectedDate, search: "" },
            { preserveState: true, replace: true },
        );
    };

    const totals = useMemo(() => {
        const totalBoxes = productCounts.reduce(
            (sum, p) => sum + Number(p.total_quantity || 0),
            0,
        );
        const completedBoxes = productCounts.reduce(
            (sum, p) => sum + Number(p.completed_quantity || 0),
            0,
        );
        const urgentPending = orders.data.filter(
            (o) => o.is_urgent && o.status !== "completed",
        ).length;

        return { totalBoxes, completedBoxes, urgentPending };
    }, [productCounts, orders.data]);

    const filteredOrders = useMemo(() => {
        return orders.data.filter((o) => {
            if (selectedTime && (o.delivery_time?.trim() || "No time") !== selectedTime) {
                return false;
            }
            if (statusFilter === "all") return true;
            if (statusFilter === "urgent") {
                return o.is_urgent && o.status !== "completed";
            }
            return o.status === statusFilter;
        });
    }, [orders.data, statusFilter, selectedTime]);

    const formattedDate = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
        "en-US",
        {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
        },
    );

    const todayStr = new Date().toISOString().slice(0, 10);

    return (
        <AppLayout /* breadcrumbs={breadcrumbs} */>
            <Head title="Daily Orders" />

            <div className="space-y-6">
                {/* Page Header & KPI Strip */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-xl font-bold tracking-tight">
                                Daily Orders &amp; Fulfillment
                            </h1>
                            {totals.urgentPending > 0 && (
                                <Badge className="bg-red-600 text-white hover:bg-red-600">
                                    {totals.urgentPending} Urgent
                                </Badge>
                            )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                            {formattedDate}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {/* Date Navigator */}
                        <div className="flex items-center gap-1 rounded-xl border bg-background p-1">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() =>
                                    navigateDate(shiftDate(selectedDate, -1))
                                }
                                title="Previous day"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <div className="flex items-center gap-1.5 px-2">
                                <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                                <Input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => navigateDate(e.target.value)}
                                    className="h-8 w-auto border-0 bg-transparent p-0 text-sm font-medium shadow-none focus-visible:ring-0"
                                />
                            </div>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() =>
                                    navigateDate(shiftDate(selectedDate, 1))
                                }
                                title="Next day"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                            {selectedDate !== todayStr && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    className="h-7 px-2.5 text-xs"
                                    onClick={() => navigateDate(todayStr)}
                                >
                                    Today
                                </Button>
                            )}
                        </div>

                        {/* Fulfillment Pill */}
                        <div className="flex items-center gap-2.5 rounded-xl border bg-background px-3.5 py-2">
                            <PackageCheck className="h-4 w-4 text-primary" />
                            <div className="leading-tight">
                                <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                    Fulfilled
                                </div>
                                <div className="text-sm font-bold">
                                    {totals.completedBoxes} / {totals.totalBoxes}
                                </div>
                            </div>
                        </div>

                        {/* Daily Sales Pill */}
                        <div className="flex items-center gap-2 rounded-xl border border-t-2 border-t-emerald-500 bg-card px-4 py-2">
                            <div className="leading-tight">
                                <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                    Daily Sales
                                </div>
                                <div className="flex items-center text-base font-bold text-emerald-600 dark:text-emerald-400">
                                    <PhilippinePeso className="h-4 w-4" />
                                    {dailySales}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Production & Ready Stock Section */}
                {productCounts.length > 0 && (
                    <section className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-1">
                            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                                Production &amp; Ready Stock
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Ready Stock deducts automatically when an order is marked Completed.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {productCounts.map((product) => {
                                const total = Number(product.total_quantity || 0);
                                const completed = Number(
                                    product.completed_quantity || 0,
                                );
                                const remaining = Math.max(0, total - completed);
                                const readyQty =
                                    stockInputs[product.product_id] ??
                                    product.ready_quantity ??
                                    0;
                                const toMake = Math.max(0, remaining - readyQty);
                                const isDone = remaining === 0;
                                const progressPct =
                                    total > 0
                                        ? Math.min(100, (completed / total) * 100)
                                        : 0;

                                return (
                                    <Card
                                        key={product.product_id}
                                        className={`overflow-hidden border-t-4 bg-card shadow-sm transition-all ${
                                            isDone
                                                ? "border-t-emerald-500"
                                                : readyQty > 0
                                                  ? "border-t-sky-500"
                                                  : "border-t-indigo-500"
                                        }`}
                                    >
                                        <div className="p-4 space-y-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="font-semibold text-base truncate">
                                                    {product.product_name}
                                                </h3>
                                                <Badge
                                                    variant={
                                                        isDone
                                                            ? "default"
                                                            : "secondary"
                                                    }
                                                    className={
                                                        isDone
                                                            ? "bg-emerald-600 text-white"
                                                            : ""
                                                    }
                                                >
                                                    {completed} / {total}
                                                </Badge>
                                            </div>

                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className={`h-full rounded-full transition-all ${
                                                        isDone
                                                            ? "bg-emerald-500"
                                                            : "bg-indigo-500"
                                                    }`}
                                                    style={{
                                                        width: `${progressPct}%`,
                                                    }}
                                                />
                                            </div>

                                            <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-2.5 text-center">
                                                <div>
                                                    <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                                        Remaining
                                                    </div>
                                                    <div className="text-sm font-bold">
                                                        {remaining}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                                        Ready
                                                    </div>
                                                    <div
                                                        className={`text-sm font-bold ${
                                                            readyQty > 0
                                                                ? "text-emerald-500"
                                                                : ""
                                                        }`}
                                                    >
                                                        {readyQty}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                                        To Make
                                                    </div>
                                                    <div
                                                        className={`text-sm font-bold ${
                                                            toMake > 0
                                                                ? "text-amber-500"
                                                                : "text-emerald-500"
                                                        }`}
                                                    >
                                                        {toMake}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between gap-2 pt-0.5">
                                                <span className="text-xs font-medium text-muted-foreground">
                                                    Ready Stock
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="outline"
                                                        className="h-7 w-7 shrink-0"
                                                        onClick={() =>
                                                            saveReadyStock(
                                                                product.product_id,
                                                                readyQty - 1,
                                                            )
                                                        }
                                                        disabled={readyQty <= 0}
                                                    >
                                                        <Minus className="h-3 w-3" />
                                                    </Button>
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        value={readyQty}
                                                        onChange={(e) =>
                                                            setStockInputs(
                                                                (prev) => ({
                                                                    ...prev,
                                                                    [product.product_id]:
                                                                        Math.max(
                                                                            0,
                                                                            Number(
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                            ),
                                                                        ),
                                                                }),
                                                            )
                                                        }
                                                        onBlur={() => {
                                                            if (
                                                                readyQty !==
                                                                product.ready_quantity
                                                            ) {
                                                                saveReadyStock(
                                                                    product.product_id,
                                                                    readyQty,
                                                                );
                                                            }
                                                        }}
                                                        onKeyDown={(e) => {
                                                            if (
                                                                e.key ===
                                                                "Enter"
                                                            ) {
                                                                e.currentTarget.blur();
                                                            }
                                                        }}
                                                        className="h-7 w-14 px-1 text-center text-sm font-medium"
                                                    />
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="outline"
                                                        className="h-7 w-7 shrink-0"
                                                        onClick={() =>
                                                            saveReadyStock(
                                                                product.product_id,
                                                                readyQty + 1,
                                                            )
                                                        }
                                                    >
                                                        <Plus className="h-3 w-3" />
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    </Card>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Prep Flow & Priority Timeline */}
                <PrepFlow
                    orders={orders.data}
                    readyStockByProduct={readyStockByProduct}
                    selectedTime={selectedTime}
                    onSelectTime={setSelectedTime}
                    isFilteredBySearch={Boolean(initialSearch.trim())}
                />

                {/* Orders Table Card */}
                <Card className="overflow-hidden bg-card shadow-sm">
                    <CardHeader className="space-y-4 border-b pb-4">
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <CardTitle className="text-lg font-bold">
                                    Order Queue
                                </CardTitle>
                                <Badge variant="secondary">
                                    {filteredOrders.length} of{" "}
                                    {orders.data.length}
                                </Badge>
                            </div>

                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleSearch();
                                }}
                                className="flex w-full md:w-auto items-center gap-2"
                            >
                                <div className="relative flex-1 md:w-72">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search name, username, phone, order #..."
                                        value={search}
                                        onChange={(e) =>
                                            setSearch(e.target.value)
                                        }
                                        className="pl-8 pr-8"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={handleReset}
                                            className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                                            title="Clear search"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>
                                <Button type="submit">Search</Button>
                            </form>
                        </div>

                        {/* Quick Filter Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            {(
                                [
                                    { key: "all", label: "All" },
                                    { key: "urgent", label: "Urgent" },
                                    { key: "pending", label: "Not Started" },
                                    { key: "in-progress", label: "Preparing" },
                                    { key: "ready", label: "Ready" },
                                    { key: "completed", label: "Completed" },
                                ] as const
                            ).map((tab) => (
                                <Button
                                    key={tab.key}
                                    type="button"
                                    size="sm"
                                    variant={
                                        statusFilter === tab.key
                                            ? tab.key === "urgent"
                                                ? "destructive"
                                                : "default"
                                            : "outline"
                                    }
                                    className="h-7 rounded-full px-3 text-xs"
                                    onClick={() => setStatusFilter(tab.key)}
                                >
                                    {tab.label}
                                    {tab.key === "urgent" &&
                                        totals.urgentPending > 0 && (
                                            <span className="ml-1.5 rounded-full bg-white/20 px-1.5 text-[10px]">
                                                {totals.urgentPending}
                                            </span>
                                        )}
                                </Button>
                            ))}
                            {selectedTime && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedTime(null)}
                                    className="ml-1 inline-flex h-7 items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/20"
                                >
                                    <Clock className="h-3 w-3" />
                                    {selectedTime}
                                    <X className="h-3 w-3" />
                                </button>
                            )}
                        </div>
                    </CardHeader>

                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40 hover:bg-muted/40">
                                    <TableHead className="text-xs uppercase tracking-wider">
                                        Order
                                    </TableHead>
                                    <TableHead className="text-xs uppercase tracking-wider">
                                        Customer
                                    </TableHead>
                                    <TableHead className="text-xs uppercase tracking-wider">
                                        Item &amp; Notes
                                    </TableHead>
                                    <TableHead className="text-xs uppercase tracking-wider">
                                        Schedule &amp; Address
                                    </TableHead>
                                    <TableHead className="text-xs uppercase tracking-wider">
                                        Status
                                    </TableHead>
                                    <TableHead className="text-xs uppercase tracking-wider">
                                        Rider
                                    </TableHead>
                                    <TableHead className="text-right text-xs uppercase tracking-wider">
                                        Actions
                                    </TableHead>
                                </TableRow>
                            </TableHeader>

                            <TableBody>
                                {filteredOrders.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={7}
                                            className="py-12 text-center text-muted-foreground"
                                        >
                                            No orders found for this date
                                            {search
                                                ? ` matching "${search}"`
                                                : ""}
                                            .
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredOrders.map((item, index) => {
                                        const isUrgentActive =
                                            item.is_urgent &&
                                            item.status !== "completed";
                                        const productReadyStock =
                                            readyStockByProduct[
                                                item.product_id
                                            ] ?? 0;

                                        return (
                                            <TableRow
                                                key={item.id ?? index}
                                                className={
                                                    isUrgentActive
                                                        ? "border-l-4 border-l-red-500 bg-red-500/10 hover:bg-red-500/15"
                                                        : "hover:bg-muted/30"
                                                }
                                            >
                                                {/* Order & Type */}
                                                <TableCell className="align-top">
                                                    <div className="flex flex-col gap-1.5">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <BookingTypeBadge
                                                                type={
                                                                    item.booking_type
                                                                }
                                                            />
                                                            {isUrgentActive && (
                                                                <Badge className="bg-red-600 text-white hover:bg-red-600">
                                                                    URGENT
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <Link
                                                            href={
                                                                transactions.show(
                                                                    item.transaction_id,
                                                                ).url
                                                            }
                                                            className="text-xs font-semibold text-blue-500 hover:underline"
                                                        >
                                                            {
                                                                item.transaction
                                                                    .order_number
                                                            }
                                                        </Link>
                                                    </div>
                                                </TableCell>

                                                {/* Customer */}
                                                <TableCell className="align-top">
                                                    <CustomerDetail
                                                        customer={
                                                            item.transaction
                                                                .customer
                                                        }
                                                    />
                                                </TableCell>

                                                {/* Item & Notes */}
                                                <TableCell className="align-top">
                                                    <div className="flex flex-col gap-1.5">
                                                        <div className="font-medium">
                                                            {item.quantity} &times;{" "}
                                                            {item.product_name}
                                                        </div>

                                                        {isUrgentActive &&
                                                            productReadyStock >
                                                                0 && (
                                                                <span className="inline-flex w-fit items-center rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-500">
                                                                    Stock Ready:{" "}
                                                                    {
                                                                        productReadyStock
                                                                    }
                                                                </span>
                                                            )}

                                                        {item.memo && (
                                                            <div className="flex max-w-[240px] items-start gap-1.5 text-xs text-muted-foreground whitespace-normal break-words">
                                                                <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                                                                <span>
                                                                    {item.memo}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </TableCell>

                                                {/* Schedule & Address */}
                                                <TableCell className="align-top">
                                                    <div className="flex flex-col gap-1">
                                                        <div className="flex items-center gap-1.5 text-sm font-medium">
                                                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                                            <span>
                                                                {
                                                                    item.delivery_time
                                                                }
                                                            </span>
                                                        </div>
                                                        {item.delivery_address && (
                                                            <div className="flex max-w-[220px] items-start gap-1.5 text-xs text-muted-foreground whitespace-normal break-words">
                                                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                                                <span>
                                                                    {
                                                                        item.delivery_address
                                                                    }
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </TableCell>

                                                {/* Status */}
                                                <TableCell className="align-top">
                                                    <select
                                                        value={item.status}
                                                        onChange={(e) => {
                                                            const newStatus =
                                                                e.target.value;
                                                            router.put(
                                                                route(
                                                                    "lalamove.updateStatus",
                                                                    item.id,
                                                                ),
                                                                {
                                                                    status: newStatus,
                                                                },
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            );
                                                        }}
                                                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none transition ${
                                                            statusMap[
                                                                item.status
                                                            ]?.className ||
                                                            "bg-zinc-100 text-zinc-800"
                                                        }`}
                                                    >
                                                        {Object.entries(
                                                            statusMap,
                                                        ).map(
                                                            ([key, status]) => (
                                                                <option
                                                                    key={key}
                                                                    value={key}
                                                                >
                                                                    {
                                                                        status.label
                                                                    }
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </TableCell>

                                                {/* Rider */}
                                                <TableCell className="align-top">
                                                    {item.lalamove ? (
                                                        <div className="flex flex-col gap-0.5 text-xs">
                                                            <span className="font-medium">
                                                                {item.lalamove
                                                                    .rider_name ||
                                                                    "Assigned"}
                                                            </span>
                                                            {item.lalamove
                                                                .contact_no && (
                                                                <span className="text-muted-foreground">
                                                                    {
                                                                        item
                                                                            .lalamove
                                                                            .contact_no
                                                                    }
                                                                </span>
                                                            )}
                                                            {item.lalamove
                                                                .memo && (
                                                                <a
                                                                    href={
                                                                        item
                                                                            .lalamove
                                                                            .memo
                                                                    }
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="inline-flex items-center gap-1 text-blue-500 hover:underline"
                                                                >
                                                                    Track
                                                                    <ExternalLink className="h-3 w-3" />
                                                                </a>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">
                                                            &mdash;
                                                        </span>
                                                    )}
                                                </TableCell>

                                                {/* Actions */}
                                                <TableCell className="align-top text-right">
                                                    <div className="inline-flex items-center justify-end gap-1.5">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant={
                                                                item.is_urgent
                                                                    ? "destructive"
                                                                    : "outline"
                                                            }
                                                            onClick={() =>
                                                                toggleUrgent(
                                                                    item,
                                                                )
                                                            }
                                                            className="h-8 gap-1 px-2.5 text-xs"
                                                            title={
                                                                item.is_urgent
                                                                    ? "Remove urgent flag"
                                                                    : "Mark as urgent"
                                                            }
                                                        >
                                                            <AlertTriangle className="h-3.5 w-3.5" />
                                                            {item.is_urgent
                                                                ? "Urgent"
                                                                : "Urgent"}
                                                        </Button>
                                                        <EditLalamoveRider
                                                            order={item}
                                                        />
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
};

export default LalamovePage;
