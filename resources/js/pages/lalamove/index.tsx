import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AppLayout from "@/layouts/app-layout";
import { dashboard } from "@/routes";
import { BreadcrumbItem } from "@/types";
import { Head, Link, router, usePage } from "@inertiajs/react";
import React, { useEffect, useState } from "react";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import AddLalamoveRider from "./components/add-rider";
import { LalamoveType } from "@/types/lalamove";
import { Badge } from "@/components/ui/badge";
import EditLalamoveRider from "./components/edit-rider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { route } from "ziggy-js";
import { OrderItemTypes } from "@/types/order_items";
import transactions from "@/routes/transactions";
import CustomerDetail from "./components/customer-detail";
import { BookingTypeBadge } from "@/components/custom/booking-type-badge";
import { AlertTriangle, CalendarIcon, Minus, PhilippinePeso, Plus, Search, X } from "lucide-react";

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
];

const statusMap: Record<
    string,
    { label: string; className: string }
> = {
    pending: {
        label: "Not Yet Started",
        className: "bg-gray-100 text-gray-800",
    },
    "in-progress": {
        label: "Preparing",
        className: "bg-yellow-100 text-yellow-800",
    },
    ready: {
        label: "Ready",
        className: "bg-blue-100 text-blue-800",
    },
    completed: {
        label: "Completed",
        className: "bg-green-100 text-green-800",
    },
};

const bookingTypeMap: Record<
    string,
    { label: string; className: string }
> = {
    pickup: {
        label: "Pick Up",
        className: "bg-yellow-100 text-yellow-800",
    },
    customer_booked: {
        label: "Customer Will Book",
        className: "bg-blue-100 text-blue-800",
    },
    staff_booked: {
        label: "I Will Book",
        className: "bg-green-100 text-green-800",
    },
};


const LalamovePage: React.FC<Props> = ({ orders, productCounts, date, dailySales, search: initialSearch = "" }) => {
const [search, setSearch] = useState(initialSearch);
const [selectedDate, setSelectedDate] = useState<string>(date.slice(0, 10));
const [stockInputs, setStockInputs] = useState<Record<number, number>>({});

useEffect(() => {
    setSearch(initialSearch);
}, [initialSearch]);

useEffect(() => {
    setSelectedDate(date.slice(0, 10));
}, [date]);

useEffect(() => {
    const next: Record<number, number> = {};
    productCounts.forEach((p) => {
        next[p.product_id] = p.ready_quantity ?? 0;
    });
    setStockInputs(next);
}, [productCounts]);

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

const readyStockByProduct = Object.fromEntries(
    productCounts.map((p) => [p.product_id, stockInputs[p.product_id] ?? p.ready_quantity ?? 0]),
);

const handleSearch = (value = search) => {
    router.get(
        route("lalamove.index"),
        { search: value.trim(), date: selectedDate },
        {
            preserveState: true,
            replace: true,
        },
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


    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Daily Orders" />

            <div className="space-y-6">
                {/* Top Header Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border bg-card p-4 shadow-sm dark:bg-[#222124]">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <CalendarIcon className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Delivery Date
                            </p>
                            <Input
                                type="date"
                                value={selectedDate}
                                onChange={(e) => {
                                    const nextDate = e.target.value;
                                    setSelectedDate(nextDate);
                                    router.get(
                                        route("lalamove.index"),
                                        { date: nextDate, search: search.trim() },
                                        {
                                            preserveState: true,
                                            replace: true,
                                        },
                                    );
                                }}
                                className="mt-0.5 h-8 w-auto border-0 bg-transparent p-0 text-sm font-semibold shadow-none focus-visible:ring-0"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-3 rounded-lg bg-muted/50 px-4 py-2.5">
                        <span className="text-sm text-muted-foreground">Sales for Selected Day</span>
                        <span className="flex items-center text-lg font-bold text-emerald-500">
                            <PhilippinePeso className="h-4 w-4" />
                            {dailySales}
                        </span>
                    </div>
                </div>

                {/* Production & Ready Stock Cards */}
                {productCounts.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                        {productCounts.map((product) => {
                            const remaining = Math.max(
                                0,
                                Number(product.total_quantity) - Number(product.completed_quantity),
                            );
                            const readyQty = stockInputs[product.product_id] ?? product.ready_quantity ?? 0;
                            const toMake = Math.max(0, remaining - readyQty);
                            const isDone = remaining === 0;

                            return (
                                <Card
                                    key={product.product_id}
                                    className={`p-4 transition-colors ${
                                        isDone
                                            ? "border-emerald-500/60 bg-emerald-500/10"
                                            : "dark:bg-[#1E1F23]"
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="font-semibold text-base truncate">
                                            {product.product_name}
                                        </h3>
                                        <Badge
                                            variant={isDone ? "default" : "secondary"}
                                            className={isDone ? "bg-emerald-600 text-white" : ""}
                                        >
                                            {product.completed_quantity} / {product.total_quantity}
                                        </Badge>
                                    </div>

                                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2 text-center">
                                        <div>
                                            <div className="text-[10px] uppercase text-muted-foreground">
                                                Remaining
                                            </div>
                                            <div className="text-sm font-bold">{remaining}</div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] uppercase text-muted-foreground">
                                                Ready
                                            </div>
                                            <div
                                                className={`text-sm font-bold ${
                                                    readyQty > 0 ? "text-emerald-500" : ""
                                                }`}
                                            >
                                                {readyQty}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] uppercase text-muted-foreground">
                                                To Make
                                            </div>
                                            <div
                                                className={`text-sm font-bold ${
                                                    toMake > 0 ? "text-amber-500" : "text-emerald-500"
                                                }`}
                                            >
                                                {toMake}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-3 flex items-center justify-between gap-2">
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
                                                    saveReadyStock(product.product_id, readyQty - 1)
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
                                                    setStockInputs((prev) => ({
                                                        ...prev,
                                                        [product.product_id]: Math.max(
                                                            0,
                                                            Number(e.target.value),
                                                        ),
                                                    }))
                                                }
                                                onBlur={() => {
                                                    if (readyQty !== product.ready_quantity) {
                                                        saveReadyStock(product.product_id, readyQty);
                                                    }
                                                }}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        e.currentTarget.blur();
                                                    }
                                                }}
                                                className="h-7 w-14 text-center text-sm px-1"
                                            />
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="outline"
                                                className="h-7 w-7 shrink-0"
                                                onClick={() =>
                                                    saveReadyStock(product.product_id, readyQty + 1)
                                                }
                                            >
                                                <Plus className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                )}

                {/* Orders Table Card */}
                <Card className="dark:bg-[#222124] overflow-hidden">
                    <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
                        <div className="flex items-center gap-3">
                            <CardTitle className="text-lg font-bold">
                                Orders for{" "}
                                <span className="text-primary">
                                    {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", {
                                        weekday: "long",
                                        month: "long",
                                        day: "numeric",
                                        year: "numeric",
                                    })}
                                </span>
                            </CardTitle>
                            <Badge variant="secondary">{orders.data.length} items</Badge>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleSearch();
                            }}
                            className="flex w-full sm:w-auto items-center gap-2"
                        >
                            <div className="relative flex-1 sm:w-64">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search name, username, order #..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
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
                            {search && (
                                <Button onClick={handleReset} variant="secondary" type="button">
                                    Reset
                                </Button>
                            )}
                        </form>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>#</TableHead>
                                    <TableHead>Priority</TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead>Order</TableHead>
                                    <TableHead>Delivery Time & Address</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Notes</TableHead>
                                    <TableHead>Lalamove</TableHead>
                                    <TableHead>Link</TableHead>
                                    
                                    <TableHead />
                                </TableRow>
                            </TableHeader>

                            <TableBody>
                                {orders.data.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={10}
                                            className="py-10 text-center text-muted-foreground"
                                        >
                                            No orders found for this date
                                            {search ? ` matching "${search}"` : ""}.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                orders.data.map((item, index) => {
                                    const isUrgentActive = item.is_urgent && item.status !== "completed";
                                    const productReadyStock = readyStockByProduct[item.product_id] ?? 0;

                                    return (
                                    <TableRow
                                        key={item.id ?? index}
                                        className={
                                            isUrgentActive
                                                ? "bg-red-500/15 hover:bg-red-500/25 border-l-4 border-l-red-500"
                                                : undefined
                                        }
                                    >
                                        <TableCell>
                                            <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-1.5">
                                                <BookingTypeBadge type={item.booking_type} />
                                                {isUrgentActive && (
                                                    <Badge className="bg-red-600 text-white hover:bg-red-600">
                                                        URGENT
                                                    </Badge>
                                                )}
                                            </div>
                                            <Link href={transactions.show(item.transaction_id).url}>
                                            <div className="text-blue-500">{item.transaction.order_number}</div>
                                            </Link>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={item.is_urgent ? "destructive" : "outline"}
                                                onClick={() => toggleUrgent(item)}
                                                className="h-7 gap-1 text-xs"
                                            >
                                                <AlertTriangle className="h-3.5 w-3.5" />
                                                {item.is_urgent ? "Urgent" : "Mark Urgent"}
                                            </Button>
                                        </TableCell>
                                        <TableCell><CustomerDetail customer={item.transaction.customer}/></TableCell>
                                        <TableCell>
                                            <div className="flex flex-col gap-1">
                                                <span>{item.quantity} - {item.product_name}</span>
                                                {isUrgentActive && productReadyStock > 0 && (
                                                    <span className="inline-flex w-fit items-center rounded bg-emerald-600/20 px-1.5 py-0.5 text-xs font-medium text-emerald-400">
                                                        Stock Ready: {productReadyStock}
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col">
                                                <div>{item.delivery_time}</div>
                                                <div className="text-xs text-gray-400 max-w-[200px] whitespace-normal break-words">
                                                {item.delivery_address}
                                                </div>

                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <select
                                                value={item.status}
                                                onChange={(e) => {
                                                const newStatus = e.target.value;
                                                router.put(route("lalamove.updateStatus", item.id), {
                                                    status: newStatus,
                                                }, {
                                                    preserveScroll: true,
                                                    onSuccess: () => {
                                                    // optionally show a toast or refresh the table
                                                    },
                                                });
                                                }}
                                                className={`px-2 py-1 rounded ${
                                                statusMap[item.status]?.className || "bg-gray-100 text-gray-800"
                                                }`}
                                            >
                                                {Object.entries(statusMap).map(([key, status]) => (
                                                <option key={key} value={key}>
                                                    {status.label}
                                                </option>
                                                ))}
                                            </select>
                                        </TableCell>


                                        <TableCell className="max-w-[250px] whitespace-normal break-words">
                                            {item.memo}
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex flex-col">
                                            <div>{item.lalamove && (item.lalamove.contact_no)}</div>
                                            <div className="text-xs text-gray-400">{item.lalamove && (item.lalamove.rider_name)}</div>
                                            </div>
                                            </TableCell>
                                        
                                        <TableCell>
                                            {item.lalamove && (item.lalamove.memo && (
                                                <a
                                                    href={item.lalamove.memo}
                                                    className="text-blue-600 underline"
                                                    target="_blank"
                                                >
                                                    Link
                                                </a>
                                            ))}
                                        </TableCell>
                                        <TableCell>
                                            <EditLalamoveRider order={item} />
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
