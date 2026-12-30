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
    ArrowUp,
    ArrowUpDown,
    CalendarIcon,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronsDownUp,
    ChevronsUpDown,
    Clock,
    ClockAlert,
    ExternalLink,
    Flower2,
    Layers,
    MapPin,
    Minus,
    Package,
    PackageCheck,
    PhilippinePeso,
    PieChart,
    Plus,
    Search,
    StickyNote,
    Users,
    X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { route } from "ziggy-js";
import CustomerDetail from "./components/customer-detail";
import EditOrderItem from "./components/edit-order-item";
import EditLalamoveRider from "./components/edit-rider";
import PrepFlow from "./components/prep-flow";

type ProductCount = {
    product_id: number;
    product_name: string;
    total_quantity: number;
    completed_quantity: number;
    ready_quantity: number;
    reserved_quantity: number;
    available_quantity: number;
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
            "bg-oat text-[#5c4335] border-[#d6c3a8] dark:bg-[#3a2a22] dark:text-[#e6d5bc] dark:border-[#5e4437]",
    },
    "in-progress": {
        label: "Preparing",
        className:
            "bg-[#f5e4cd] text-[#6e3e14] border-[#d9aa79] dark:bg-caramel/25 dark:text-[#efc492] dark:border-caramel/45",
    },
    ready: {
        label: "Ready",
        className:
            "bg-[#efe0d3] text-[#5a2f1a] border-[#c99d80] dark:bg-cinnamon/25 dark:text-[#e6bf9f] dark:border-cinnamon/45",
    },
    completed: {
        label: "Completed",
        className:
            "bg-[#e6d8cc] text-espresso border-[#b89c8a] dark:bg-roast/50 dark:text-[#e3cfc0] dark:border-walnut/60",
    },
};

type StatusFilter =
    | "active"
    | "all"
    | "overdue"
    | "urgent"
    | "pending"
    | "in-progress"
    | "ready"
    | "completed";

type SortOrder = "priority" | "created_asc" | "created_desc";

type CustomerGroup = {
    key: string;
    customer: OrderItemTypes["transaction"]["customer"];
    items: OrderItemTypes[];
    totalBoxes: number;
    hasUrgent: boolean;
    hasOverdue: boolean;
    uniqueTimes: string[];
};

type TimeSlotGroup = {
    timeLabel: string;
    minutes: number;
    items: OrderItemTypes[];
    customerGroups: CustomerGroup[];
    orderCount: number;
    totalBoxes: number;
    completedCount: number;
    urgentCount: number;
    overdueCount: number;
    productSummary: { name: string; qty: number }[];
};

function parseTimeToMinutes(timeStr: string | null | undefined): number {
    if (!timeStr) return 24 * 60 + 1;
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return 24 * 60 + 1;

    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const meridian = match[3].toUpperCase();

    if (meridian === "PM" && hours < 12) hours += 12;
    if (meridian === "AM" && hours === 12) hours = 0;

    return hours * 60 + minutes;
}

function getOrderDueDate(item: OrderItemTypes, fallbackDate: string): Date | null {
    const dateMatch = (item.delivery_date || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    const fallbackMatch = fallbackDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const parts = dateMatch ?? fallbackMatch;
    if (!parts) return null;

    const year = Number(parts[1]);
    const month = Number(parts[2]) - 1;
    const day = Number(parts[3]);

    const minutesFromMidnight = parseTimeToMinutes(item.delivery_time);
    if (minutesFromMidnight > 24 * 60) {
        return new Date(year, month, day, 23, 59, 59, 999);
    }

    const hours = Math.floor(minutesFromMidnight / 60);
    const minutes = minutesFromMidnight % 60;
    return new Date(year, month, day, hours, minutes, 0, 0);
}

function formatOverdueDuration(minutesLate: number): string {
    if (minutesLate < 60) return `${minutesLate}m`;
    const hours = Math.floor(minutesLate / 60);
    const mins = minutesLate % 60;
    if (hours < 24) {
        return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

function buildCustomerGroups(
    items: OrderItemTypes[],
    overdueByItemId: Record<number, number | null>,
): CustomerGroup[] {
    const groups: CustomerGroup[] = [];
    const groupMap = new Map<string, CustomerGroup>();

    for (const item of items) {
        const customer = item.transaction?.customer;
        const key = customer?.id
            ? `customer-${customer.id}`
            : customer
              ? `name-${(customer.username || "").trim().toLowerCase()}|${(customer.name || "").trim().toLowerCase()}|${(customer.phone || "").trim()}`
              : `item-${item.id}`;

        let group = groupMap.get(key);
        if (!group) {
            group = {
                key,
                customer,
                items: [],
                totalBoxes: 0,
                hasUrgent: false,
                hasOverdue: false,
                uniqueTimes: [],
            };
            groupMap.set(key, group);
            groups.push(group);
        }

        group.items.push(item);
        group.totalBoxes += Number(item.quantity || 0);
        if (item.is_urgent && item.status !== "completed") {
            group.hasUrgent = true;
        }
        if ((overdueByItemId[item.id] ?? null) !== null) {
            group.hasOverdue = true;
        }
        const time = item.delivery_time?.trim();
        if (time && !group.uniqueTimes.includes(time)) {
            group.uniqueTimes.push(time);
        }
    }

    return groups;
}

function shiftDate(dateStr: string, days: number): string {
    const d = new Date(`${dateStr}T00:00:00`);
    d.setDate(d.getDate() + days);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function getIngredientPerUnit(productName: string): {
    brie: number;
    flower: number;
} {
    const name = (productName || "").toLowerCase();

    if (/\bplatter\b/.test(name)) {
        return { brie: 1, flower: 1 };
    }
    if (/\bgrande\b/.test(name)) {
        return { brie: 1, flower: 1 };
    }
    if (/\bmoyenne\b/.test(name)) {
        return { brie: 0.5, flower: 1 };
    }
    if (/\bmedium\b|\bmed\b/.test(name)) {
        return { brie: 0.5, flower: 0 };
    }
    if (/\bpetite\b/.test(name)) {
        return { brie: 0.25, flower: 0 };
    }

    return { brie: 0, flower: 0 };
}

function formatIngredientQty(value: number): string {
    const rounded = Math.round(value * 4) / 4;
    const whole = Math.floor(rounded);
    const rem = Math.round((rounded - whole) * 4);
    const fractionMap: Record<number, string> = {
        1: "¼",
        2: "½",
        3: "¾",
    };

    if (rem === 0) return String(whole);
    if (whole === 0) return fractionMap[rem];
    return `${whole} ${fractionMap[rem]}`;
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
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
    const [sortOrder, setSortOrder] = useState<SortOrder>("priority");
    const [selectedTime, setSelectedTime] = useState<string | null>(null);
    const [groupByTime, setGroupByTime] = useState(true);
    const [collapsedTimes, setCollapsedTimes] = useState<Record<string, boolean>>({});
    const [now, setNow] = useState<number>(() => Date.now());
    const [showFloatingStock, setShowFloatingStock] = useState(false);
    const [floatingStockMinimized, setFloatingStockMinimized] = useState(false);
    const stockSectionRef = useRef<HTMLElement | null>(null);

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 60_000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const el = stockSectionRef.current;
        if (!el || productCounts.length === 0) {
            setShowFloatingStock(false);
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                // Show floating card only once user has scrolled past the stock section
                setShowFloatingStock(
                    !entry.isIntersecting && entry.boundingClientRect.bottom < 0,
                );
            },
            { threshold: 0 },
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [productCounts.length]);

    const scrollToStock = () => {
        stockSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    useEffect(() => {
        setSearch(initialSearch);
    }, [initialSearch]);

    useEffect(() => {
        setSelectedDate(date.slice(0, 10));
        setSelectedTime(null);
        setCollapsedTimes({});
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

    const availableStockByProduct = useMemo(
        () =>
            Object.fromEntries(
                productCounts.map((p) => [
                    p.product_id,
                    Math.max(
                        0,
                        Number(p.ready_quantity ?? 0) -
                            Number(p.reserved_quantity ?? 0),
                    ),
                ]),
            ),
        [productCounts],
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

    const overdueByItemId = useMemo(() => {
        const map: Record<number, number | null> = {};
        for (const item of orders.data) {
            if (item.status === "completed") {
                map[item.id] = null;
                continue;
            }
            const due = getOrderDueDate(item, selectedDate);
            if (!due || now <= due.getTime()) {
                map[item.id] = null;
                continue;
            }
            const minsLate = Math.max(1, Math.floor((now - due.getTime()) / 60_000));
            map[item.id] = minsLate;
        }
        return map;
    }, [orders.data, selectedDate, now]);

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
        const overdueCount = orders.data.filter(
            (o) => (overdueByItemId[o.id] ?? null) !== null,
        ).length;
        const completedCount = orders.data.filter(
            (o) => o.status === "completed",
        ).length;

        return {
            totalBoxes,
            completedBoxes,
            urgentPending,
            overdueCount,
            completedCount,
        };
    }, [productCounts, orders.data, overdueByItemId]);

    const filteredOrders = useMemo(() => {
        const filtered = orders.data.filter((o) => {
            if (selectedTime && (o.delivery_time?.trim() || "No time") !== selectedTime) {
                return false;
            }
            if (statusFilter === "active") return o.status !== "completed";
            if (statusFilter === "all") return true;
            if (statusFilter === "overdue") {
                return (overdueByItemId[o.id] ?? null) !== null;
            }
            if (statusFilter === "urgent") {
                return o.is_urgent && o.status !== "completed";
            }
            return o.status === statusFilter;
        });

        if (sortOrder === "priority") {
            return filtered;
        }

        const direction = sortOrder === "created_asc" ? 1 : -1;
        return [...filtered].sort((a, b) => {
            const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
            if (timeA !== timeB) return (timeA - timeB) * direction;
            return (a.id - b.id) * direction;
        });
    }, [orders.data, statusFilter, selectedTime, sortOrder, overdueByItemId]);

    const isTimeGroupingActive = groupByTime && sortOrder === "priority";

    const groupedOrders = useMemo(
        () => buildCustomerGroups(filteredOrders, overdueByItemId),
        [filteredOrders, overdueByItemId],
    );

    const timeSlotGroups = useMemo<TimeSlotGroup[]>(() => {
        if (!isTimeGroupingActive) return [];

        const map = new Map<string, OrderItemTypes[]>();
        for (const item of filteredOrders) {
            const label = item.delivery_time?.trim() || "No time";
            const list = map.get(label);
            if (list) {
                list.push(item);
            } else {
                map.set(label, [item]);
            }
        }

        return Array.from(map.entries())
            .map(([timeLabel, items]) => {
                const productMap = new Map<string, number>();
                let totalBoxes = 0;
                let completedCount = 0;
                let urgentCount = 0;
                let overdueCount = 0;

                for (const item of items) {
                    const qty = Number(item.quantity || 0);
                    totalBoxes += qty;
                    if (item.status === "completed") completedCount += 1;
                    if (item.is_urgent && item.status !== "completed") {
                        urgentCount += 1;
                    }
                    if ((overdueByItemId[item.id] ?? null) !== null) {
                        overdueCount += 1;
                    }
                    const name = item.product_name || "Unknown";
                    productMap.set(name, (productMap.get(name) ?? 0) + qty);
                }

                return {
                    timeLabel,
                    minutes: parseTimeToMinutes(timeLabel),
                    items,
                    customerGroups: buildCustomerGroups(items, overdueByItemId),
                    orderCount: items.length,
                    totalBoxes,
                    completedCount,
                    urgentCount,
                    overdueCount,
                    productSummary: Array.from(productMap.entries())
                        .map(([name, qty]) => ({ name, qty }))
                        .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name)),
                };
            })
            .sort(
                (a, b) =>
                    a.minutes - b.minutes || a.timeLabel.localeCompare(b.timeLabel),
            );
    }, [filteredOrders, isTimeGroupingActive, overdueByItemId]);

    const allSlotsCollapsed =
        timeSlotGroups.length > 0 &&
        timeSlotGroups.every((slot) => collapsedTimes[slot.timeLabel]);

    const toggleTimeSlotCollapse = (timeLabel: string) => {
        setCollapsedTimes((prev) => ({
            ...prev,
            [timeLabel]: !prev[timeLabel],
        }));
    };

    const toggleAllTimeSlots = () => {
        if (allSlotsCollapsed) {
            setCollapsedTimes({});
        } else {
            const next: Record<string, boolean> = {};
            timeSlotGroups.forEach((slot) => {
                next[slot.timeLabel] = true;
            });
            setCollapsedTimes(next);
        }
    };

    const multiOrderCustomerCount = useMemo(() => {
        if (isTimeGroupingActive) {
            return timeSlotGroups.reduce(
                (sum, slot) =>
                    sum + slot.customerGroups.filter((g) => g.items.length > 1).length,
                0,
            );
        }
        return groupedOrders.filter((g) => g.items.length > 1).length;
    }, [isTimeGroupingActive, timeSlotGroups, groupedOrders]);

    const ingredientsNeeded = useMemo(() => {
        let brieTotal = 0;
        let brieRemaining = 0;
        let flowerTotal = 0;
        let flowerRemaining = 0;

        const brieBreakdown: {
            productId: number;
            productName: string;
            qty: number;
            perUnit: number;
            amount: number;
        }[] = [];

        const flowerBreakdown: {
            productId: number;
            productName: string;
            qty: number;
            perUnit: number;
            amount: number;
        }[] = [];

        const unmatchedProducts: string[] = [];

        for (const p of productCounts) {
            const totalQty = Number(p.total_quantity || 0);
            if (totalQty <= 0) continue;

            const completedQty = Number(p.completed_quantity || 0);
            const remainingQty = Math.max(0, totalQty - completedQty);
            const rule = getIngredientPerUnit(p.product_name);

            if (rule.brie === 0 && rule.flower === 0) {
                unmatchedProducts.push(p.product_name);
                continue;
            }

            if (rule.brie > 0) {
                const amount = totalQty * rule.brie;
                brieTotal += amount;
                brieRemaining += remainingQty * rule.brie;
                brieBreakdown.push({
                    productId: p.product_id,
                    productName: p.product_name,
                    qty: totalQty,
                    perUnit: rule.brie,
                    amount,
                });
            }

            if (rule.flower > 0) {
                const amount = totalQty * rule.flower;
                flowerTotal += amount;
                flowerRemaining += remainingQty * rule.flower;
                flowerBreakdown.push({
                    productId: p.product_id,
                    productName: p.product_name,
                    qty: totalQty,
                    perUnit: rule.flower,
                    amount,
                });
            }
        }

        return {
            brieTotal,
            brieRemaining,
            brieWhole: Math.ceil(brieTotal),
            brieBreakdown,
            flowerTotal,
            flowerRemaining,
            flowerBreakdown,
            unmatchedProducts,
        };
    }, [productCounts]);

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
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-xl font-bold tracking-tight">
                                Daily Orders &amp; Fulfillment
                            </h1>
                            {totals.overdueCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedTime(null);
                                        setStatusFilter("overdue");
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white transition hover:bg-red-700"
                                    title="Show overdue orders"
                                >
                                    <ClockAlert className="h-3.5 w-3.5" />
                                    {totals.overdueCount} Overdue
                                </button>
                            )}
                            {totals.urgentPending > 0 && (
                                <Badge className="bg-mahogany text-ivory hover:bg-mahogany">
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
                        <div className="flex items-center gap-2 rounded-xl border border-t-2 border-t-roast bg-card px-4 py-2">
                            <div className="leading-tight">
                                <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                    Daily Sales
                                </div>
                                <div className="flex items-center text-base font-bold text-roast dark:text-[#e6cfbc]">
                                    <PhilippinePeso className="h-4 w-4" />
                                    {dailySales}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Ingredients Needed Section */}
                {productCounts.length > 0 && (
                    <section className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-1">
                            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                                Ingredients Needed
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Brie Cheese &amp; Flower Salami based on
                                today&apos;s order items.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Brie Cheese Card */}
                            <Card className="overflow-hidden border-t-4 border-t-caramel bg-card shadow-sm">
                                <div className="p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-caramel/15 text-caramel">
                                                <PieChart className="h-4.5 w-4.5" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-semibold text-espresso">
                                                    Brie Cheese
                                                </h3>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Petite ¼ &bull; Med/Moyenne
                                                    ½ &bull; Grande/Platter 1
                                                </p>
                                            </div>
                                        </div>

                                        <div className="text-right">
                                            <div className="flex items-baseline justify-end gap-1.5">
                                                <span className="text-2xl font-bold tracking-tight text-caramel dark:text-[#efc492]">
                                                    {formatIngredientQty(
                                                        ingredientsNeeded.brieTotal,
                                                    )}
                                                </span>
                                                <span className="text-xs font-medium text-muted-foreground">
                                                    {ingredientsNeeded.brieTotal ===
                                                    1
                                                        ? "wheel"
                                                        : "wheels"}
                                                </span>
                                            </div>
                                            {ingredientsNeeded.brieTotal % 1 !==
                                                0 && (
                                                <div className="text-[11px] font-medium text-muted-foreground">
                                                    Prep{" "}
                                                    {
                                                        ingredientsNeeded.brieWhole
                                                    }{" "}
                                                    whole
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2 text-xs">
                                        <span className="text-muted-foreground">
                                            Remaining (uncompleted)
                                        </span>
                                        <Badge
                                            variant="secondary"
                                            className={
                                                ingredientsNeeded.brieRemaining ===
                                                0
                                                    ? "bg-roast text-ivory"
                                                    : "bg-caramel/15 text-[#6e3e14] dark:text-[#efc492]"
                                            }
                                        >
                                            {ingredientsNeeded.brieRemaining ===
                                            0
                                                ? "All done"
                                                : `${formatIngredientQty(ingredientsNeeded.brieRemaining)} left`}
                                        </Badge>
                                    </div>

                                    {ingredientsNeeded.brieBreakdown.length >
                                    0 ? (
                                        <div className="flex flex-wrap gap-1.5">
                                            {ingredientsNeeded.brieBreakdown.map(
                                                (b) => (
                                                    <span
                                                        key={b.productId}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2D5BA] bg-cream/60 px-2 py-1 text-[11px] text-espresso"
                                                        title={`${b.qty} × ${formatIngredientQty(b.perUnit)} per unit`}
                                                    >
                                                        <span className="font-semibold">
                                                            {b.qty}&times;
                                                        </span>
                                                        <span className="max-w-[140px] truncate">
                                                            {b.productName}
                                                        </span>
                                                        <span className="font-bold text-caramel">
                                                            =
                                                            {formatIngredientQty(
                                                                b.amount,
                                                            )}
                                                        </span>
                                                    </span>
                                                ),
                                            )}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted-foreground">
                                            No Brie required for today&apos;s
                                            orders.
                                        </p>
                                    )}
                                </div>
                            </Card>

                            {/* Flower Salami Card */}
                            <Card className="overflow-hidden border-t-4 border-t-cinnamon bg-card shadow-sm">
                                <div className="p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cinnamon/15 text-cinnamon">
                                                <Flower2 className="h-4.5 w-4.5" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-semibold text-espresso">
                                                    Flower Salami
                                                </h3>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Moyenne 1 &bull; Grande 1
                                                    &bull; Platter 1
                                                </p>
                                            </div>
                                        </div>

                                        <div className="text-right">
                                            <div className="flex items-baseline justify-end gap-1.5">
                                                <span className="text-2xl font-bold tracking-tight text-cinnamon dark:text-[#e6bf9f]">
                                                    {formatIngredientQty(
                                                        ingredientsNeeded.flowerTotal,
                                                    )}
                                                </span>
                                                <span className="text-xs font-medium text-muted-foreground">
                                                    {ingredientsNeeded.flowerTotal ===
                                                    1
                                                        ? "flower"
                                                        : "flowers"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2 text-xs">
                                        <span className="text-muted-foreground">
                                            Remaining (uncompleted)
                                        </span>
                                        <Badge
                                            variant="secondary"
                                            className={
                                                ingredientsNeeded.flowerRemaining ===
                                                0
                                                    ? "bg-roast text-ivory"
                                                    : "bg-cinnamon/15 text-[#5a2f1a] dark:text-[#e6bf9f]"
                                            }
                                        >
                                            {ingredientsNeeded.flowerRemaining ===
                                            0
                                                ? "All done"
                                                : `${formatIngredientQty(ingredientsNeeded.flowerRemaining)} left`}
                                        </Badge>
                                    </div>

                                    {ingredientsNeeded.flowerBreakdown.length >
                                    0 ? (
                                        <div className="flex flex-wrap gap-1.5">
                                            {ingredientsNeeded.flowerBreakdown.map(
                                                (f) => (
                                                    <span
                                                        key={f.productId}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2D5BA] bg-cream/60 px-2 py-1 text-[11px] text-espresso"
                                                        title={`${f.qty} × ${formatIngredientQty(f.perUnit)} per unit`}
                                                    >
                                                        <span className="font-semibold">
                                                            {f.qty}&times;
                                                        </span>
                                                        <span className="max-w-[140px] truncate">
                                                            {f.productName}
                                                        </span>
                                                        <span className="font-bold text-cinnamon">
                                                            =
                                                            {formatIngredientQty(
                                                                f.amount,
                                                            )}
                                                        </span>
                                                    </span>
                                                ),
                                            )}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted-foreground">
                                            No Flower Salami required for
                                            today&apos;s orders.
                                        </p>
                                    )}
                                </div>
                            </Card>
                        </div>

                        {ingredientsNeeded.unmatchedProducts.length > 0 && (
                            <p className="px-1 text-[11px] text-muted-foreground">
                                Not included in ingredient rules:{" "}
                                <span className="font-medium text-foreground">
                                    {ingredientsNeeded.unmatchedProducts.join(
                                        ", ",
                                    )}
                                </span>
                            </p>
                        )}
                    </section>
                )}

                {/* Production & Ready Stock Section */}
                {productCounts.length > 0 && (
                    <section
                        ref={stockSectionRef}
                        className="space-y-3 scroll-mt-4"
                    >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-1">
                            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                                Production &amp; Ready Stock
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Ready orders reserve stock automatically. Stock deducts when an order is marked Completed.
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
                                const reservedQty = Number(
                                    product.reserved_quantity || 0,
                                );
                                const availableQty = Math.max(
                                    0,
                                    readyQty - reservedQty,
                                );
                                const overReservedBy = Math.max(
                                    0,
                                    reservedQty -
                                        Number(product.ready_quantity || 0),
                                );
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
                                                ? "border-t-roast"
                                                : readyQty > 0
                                                  ? "border-t-cinnamon"
                                                  : "border-t-caramel"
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
                                                            ? "bg-roast text-ivory"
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
                                                            ? "bg-roast"
                                                            : "bg-walnut"
                                                    }`}
                                                    style={{
                                                        width: `${progressPct}%`,
                                                    }}
                                                />
                                            </div>

                                            <div className="space-y-2 rounded-xl bg-muted/40 p-2.5 text-center">
                                                <div className="grid grid-cols-3 gap-2">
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
                                                            Available
                                                        </div>
                                                        <div
                                                            className={`text-sm font-bold ${
                                                                availableQty > 0
                                                                    ? "text-roast dark:text-[#e6cfbc]"
                                                                    : "text-muted-foreground"
                                                            }`}
                                                        >
                                                            {availableQty}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                                            To Make
                                                        </div>
                                                        <div
                                                            className={`text-sm font-bold ${
                                                                toMake > 0
                                                                    ? "text-caramel dark:text-[#efc492]"
                                                                    : "text-roast dark:text-[#e6cfbc]"
                                                            }`}
                                                        >
                                                            {toMake}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between border-t border-border/60 pt-1.5 text-[11px] text-muted-foreground">
                                                    <span>
                                                        In stock:{" "}
                                                        <strong className="text-foreground">
                                                            {readyQty}
                                                        </strong>
                                                    </span>
                                                    <span>
                                                        Reserved:{" "}
                                                        <strong
                                                            className={
                                                                reservedQty > 0
                                                                    ? "text-cinnamon dark:text-[#e6bf9f]"
                                                                    : "text-foreground"
                                                            }
                                                        >
                                                            {reservedQty}
                                                        </strong>
                                                    </span>
                                                </div>

                                                {overReservedBy > 0 && (
                                                    <div className="rounded-md bg-mahogany/12 px-2 py-1 text-[11px] font-medium text-mahogany dark:text-[#e6a496]">
                                                        Over-reserved by{" "}
                                                        {overReservedBy}. Add
                                                        stock or un-ready an
                                                        order.
                                                    </div>
                                                )}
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
                                                        disabled={
                                                            readyQty <=
                                                            reservedQty
                                                        }
                                                        title={
                                                            readyQty <=
                                                                reservedQty &&
                                                            reservedQty > 0
                                                                ? `${reservedQty} box(es) reserved for Ready orders`
                                                                : undefined
                                                        }
                                                    >
                                                        <Minus className="h-3 w-3" />
                                                    </Button>
                                                    <Input
                                                        type="number"
                                                        min={reservedQty}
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
                                {statusFilter === "active" &&
                                    totals.completedCount > 0 && (
                                        <span className="text-xs text-muted-foreground">
                                            ({totals.completedCount} completed
                                            hidden)
                                        </span>
                                    )}
                                {multiOrderCustomerCount > 0 && (
                                    <Badge
                                        variant="outline"
                                        className="gap-1 border-walnut/40 bg-walnut/10 text-xs font-medium text-walnut dark:text-[#dec7b6]"
                                    >
                                        <Users className="h-3 w-3" />
                                        {multiOrderCustomerCount} multi-order{" "}
                                        {multiOrderCustomerCount === 1
                                            ? "customer"
                                            : "customers"}
                                    </Badge>
                                )}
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

                        {/* Quick Filter Tabs & Sort */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                            {(
                                [
                                    { key: "active", label: "On Process" },
                                    { key: "all", label: "All" },
                                    { key: "overdue", label: "Overdue" },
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
                                            ? tab.key === "urgent" ||
                                              tab.key === "overdue"
                                                ? "destructive"
                                                : "default"
                                            : "outline"
                                    }
                                    className={`h-7 rounded-full px-3 text-xs ${
                                        tab.key === "overdue" &&
                                        statusFilter !== "overdue" &&
                                        totals.overdueCount > 0
                                            ? "border-red-500/50 text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400"
                                            : ""
                                    }`}
                                    onClick={() => setStatusFilter(tab.key)}
                                >
                                    {tab.key === "overdue" && (
                                        <ClockAlert className="mr-1 h-3 w-3" />
                                    )}
                                    {tab.label}
                                    {tab.key === "overdue" &&
                                        totals.overdueCount > 0 && (
                                            <span
                                                className={`ml-1.5 rounded-full px-1.5 text-[10px] ${
                                                    statusFilter === "overdue"
                                                        ? "bg-white/25"
                                                        : "bg-red-600 text-white"
                                                }`}
                                            >
                                                {totals.overdueCount}
                                            </span>
                                        )}
                                    {tab.key === "urgent" &&
                                        totals.urgentPending > 0 && (
                                            <span className="ml-1.5 rounded-full bg-white/20 px-1.5 text-[10px]">
                                                {totals.urgentPending}
                                            </span>
                                        )}
                                    {tab.key === "completed" &&
                                        totals.completedCount > 0 && (
                                            <span className="ml-1.5 rounded-full bg-foreground/10 px-1.5 text-[10px]">
                                                {totals.completedCount}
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

                            <div className="flex flex-wrap items-center gap-2">
                                {sortOrder === "priority" && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={groupByTime ? "secondary" : "outline"}
                                        className="h-7 gap-1.5 rounded-full px-3 text-xs"
                                        onClick={() =>
                                            setGroupByTime((prev) => !prev)
                                        }
                                        title={
                                            groupByTime
                                                ? "Switch to flat table"
                                                : "Separate orders by delivery time"
                                        }
                                    >
                                        <Layers className="h-3 w-3" />
                                        {groupByTime ? "By Time" : "Flat"}
                                    </Button>
                                )}

                                {isTimeGroupingActive &&
                                    timeSlotGroups.length > 1 && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-7 gap-1 rounded-full px-2.5 text-xs"
                                            onClick={toggleAllTimeSlots}
                                            title={
                                                allSlotsCollapsed
                                                    ? "Expand all time slots"
                                                    : "Collapse all time slots"
                                            }
                                        >
                                            {allSlotsCollapsed ? (
                                                <>
                                                    <ChevronsUpDown className="h-3 w-3" />
                                                    Expand All
                                                </>
                                            ) : (
                                                <>
                                                    <ChevronsDownUp className="h-3 w-3" />
                                                    Collapse All
                                                </>
                                            )}
                                        </Button>
                                    )}

                                <div className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 h-7">
                                    <ArrowUpDown className="h-3 w-3 shrink-0 text-muted-foreground" />
                                    <select
                                        value={sortOrder}
                                        onChange={(e) =>
                                            setSortOrder(
                                                e.target.value as SortOrder,
                                            )
                                        }
                                        aria-label="Sort orders"
                                        className="bg-transparent text-xs font-medium text-foreground outline-none cursor-pointer pr-1"
                                    >
                                        <option value="priority">
                                            Sort: Priority &amp; Time
                                        </option>
                                        <option value="created_asc">
                                            Sort: Created (Newest at bottom)
                                        </option>
                                        <option value="created_desc">
                                            Sort: Created (Newest first)
                                        </option>
                                    </select>
                                </div>
                            </div>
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
                                            {statusFilter === "active" &&
                                            totals.completedCount > 0 &&
                                            !selectedTime ? (
                                                <div className="flex flex-col items-center gap-2">
                                                    <span>
                                                        All orders for this date
                                                        are completed.
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setStatusFilter(
                                                                "completed",
                                                            )
                                                        }
                                                    >
                                                        View{" "}
                                                        {totals.completedCount}{" "}
                                                        Completed
                                                    </Button>
                                                </div>
                                            ) : statusFilter === "active" &&
                                              totals.completedCount > 0 &&
                                              selectedTime ? (
                                                <div className="flex flex-col items-center gap-2">
                                                    <span>
                                                        No on-process orders for{" "}
                                                        {selectedTime}.
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setStatusFilter(
                                                                "all",
                                                            )
                                                        }
                                                    >
                                                        Show All Statuses
                                                    </Button>
                                                </div>
                                            ) : (
                                                <>
                                                    No orders found for this
                                                    date
                                                    {search
                                                        ? ` matching "${search}"`
                                                        : ""}
                                                    .
                                                </>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    (isTimeGroupingActive
                                        ? timeSlotGroups
                                        : [
                                              {
                                                  timeLabel: "__flat__",
                                                  minutes: 0,
                                                  items: filteredOrders,
                                                  customerGroups: groupedOrders,
                                                  orderCount: filteredOrders.length,
                                                  totalBoxes: 0,
                                                  completedCount: 0,
                                                  urgentCount: 0,
                                                  overdueCount: 0,
                                                  productSummary: [],
                                              } satisfies TimeSlotGroup,
                                          ]
                                    ).map((slot) => {
                                        const isSlotHeader =
                                            isTimeGroupingActive;
                                        const isCollapsed =
                                            isSlotHeader &&
                                            Boolean(
                                                collapsedTimes[slot.timeLabel],
                                            );
                                        const isSlotAllDone =
                                            isSlotHeader &&
                                            slot.orderCount > 0 &&
                                            slot.completedCount ===
                                                slot.orderCount;

                                        return (
                                            <React.Fragment
                                                key={
                                                    isSlotHeader
                                                        ? `slot-${slot.timeLabel}`
                                                        : "slot-flat"
                                                }
                                            >
                                                {isSlotHeader && (
                                                    <TableRow
                                                        onClick={() =>
                                                            toggleTimeSlotCollapse(
                                                                slot.timeLabel,
                                                            )
                                                        }
                                                        className={`cursor-pointer border-t-2 transition-colors ${
                                                            slot.overdueCount > 0
                                                                ? "border-l-4 border-l-red-600 bg-red-500/10 hover:bg-red-500/15"
                                                                : slot.urgentCount >
                                                                    0
                                                                  ? "border-l-4 border-l-mahogany bg-mahogany/10 hover:bg-mahogany/15"
                                                                  : isSlotAllDone
                                                                    ? "border-l-4 border-l-espresso/50 bg-muted/40 hover:bg-muted/60"
                                                                    : "border-l-4 border-l-caramel bg-oat/55 hover:bg-oat/80 dark:bg-[#2c211b] dark:hover:bg-[#362821]"
                                                        }`}
                                                    >
                                                        <TableCell
                                                            colSpan={7}
                                                            className="py-2.5"
                                                        >
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    {isCollapsed ? (
                                                                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                                    ) : (
                                                                        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                                    )}
                                                                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                                                                        {slot.overdueCount >
                                                                        0 ? (
                                                                            <ClockAlert className="h-4 w-4 text-red-600 dark:text-red-400" />
                                                                        ) : (
                                                                            <Clock className="h-4 w-4 text-[#7c4421] dark:text-[#e6cfbc]" />
                                                                        )}
                                                                        {
                                                                            slot.timeLabel
                                                                        }
                                                                    </span>
                                                                    <Badge variant="secondary">
                                                                        {
                                                                            slot.orderCount
                                                                        }{" "}
                                                                        {slot.orderCount ===
                                                                        1
                                                                            ? "order"
                                                                            : "orders"}
                                                                    </Badge>
                                                                    <Badge variant="outline">
                                                                        {
                                                                            slot.totalBoxes
                                                                        }{" "}
                                                                        {slot.totalBoxes ===
                                                                        1
                                                                            ? "box"
                                                                            : "boxes"}
                                                                    </Badge>
                                                                    {slot.overdueCount >
                                                                        0 && (
                                                                        <Badge className="gap-1 bg-red-600 text-white hover:bg-red-600">
                                                                            <ClockAlert className="h-3 w-3" />
                                                                            {
                                                                                slot.overdueCount
                                                                            }{" "}
                                                                            overdue
                                                                        </Badge>
                                                                    )}
                                                                    {slot.urgentCount >
                                                                        0 && (
                                                                        <Badge className="bg-mahogany text-ivory hover:bg-mahogany">
                                                                            {
                                                                                slot.urgentCount
                                                                            }{" "}
                                                                            urgent
                                                                        </Badge>
                                                                    )}
                                                                    {slot.completedCount >
                                                                        0 && (
                                                                        <Badge
                                                                            variant="outline"
                                                                            className="border-espresso/30 bg-[#e6d8cc]/60 text-espresso dark:border-walnut/50 dark:bg-roast/40 dark:text-[#e3cfc0]"
                                                                        >
                                                                            {
                                                                                slot.completedCount
                                                                            }
                                                                            /
                                                                            {
                                                                                slot.orderCount
                                                                            }{" "}
                                                                            done
                                                                        </Badge>
                                                                    )}
                                                                </div>

                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    {slot.productSummary.map(
                                                                        (p) => (
                                                                            <span
                                                                                key={
                                                                                    p.name
                                                                                }
                                                                                className="rounded-md border bg-background/80 px-2 py-0.5 text-[11px] font-medium text-foreground"
                                                                            >
                                                                                {
                                                                                    p.qty
                                                                                }
                                                                                &times;{" "}
                                                                                {
                                                                                    p.name
                                                                                }
                                                                            </span>
                                                                        ),
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                )}

                                                {!isCollapsed &&
                                                    slot.customerGroups.map(
                                                        (group) => {
                                        const isMultiOrder =
                                            group.items.length > 1;

                                        return (
                                            <React.Fragment
                                                key={`${slot.timeLabel}-${group.key}`}
                                            >
                                                {isMultiOrder && (
                                                    <TableRow
                                                        className={
                                                            group.hasOverdue
                                                                ? "border-l-4 border-l-red-600 bg-red-500/[0.06] hover:bg-red-500/[0.10]"
                                                                : group.hasUrgent
                                                                  ? "border-l-4 border-l-mahogany bg-mahogany/10 hover:bg-mahogany/10"
                                                                  : "border-l-4 border-l-walnut bg-walnut/10 hover:bg-walnut/10"
                                                        }
                                                    >
                                                        <TableCell
                                                            colSpan={7}
                                                            className="py-2"
                                                        >
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <Users className="h-4 w-4 text-walnut dark:text-[#dec7b6]" />
                                                                    <CustomerDetail
                                                                        customer={
                                                                            group.customer
                                                                        }
                                                                    />
                                                                    <Badge className="bg-walnut text-ivory hover:bg-walnut">
                                                                        {
                                                                            group
                                                                                .items
                                                                                .length
                                                                        }{" "}
                                                                        orders
                                                                    </Badge>
                                                                    <Badge variant="secondary">
                                                                        {
                                                                            group.totalBoxes
                                                                        }{" "}
                                                                        {group.totalBoxes ===
                                                                        1
                                                                            ? "box"
                                                                            : "boxes"}
                                                                    </Badge>
                                                                    {group.hasOverdue && (
                                                                        <Badge className="gap-1 bg-red-600 text-white hover:bg-red-600">
                                                                            <ClockAlert className="h-3 w-3" />
                                                                            Overdue
                                                                        </Badge>
                                                                    )}
                                                                    {group.hasUrgent && (
                                                                        <Badge className="bg-mahogany text-ivory hover:bg-mahogany">
                                                                            Urgent
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                                {group
                                                                    .uniqueTimes
                                                                    .length >
                                                                    0 && (
                                                                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                                                        <Clock className="h-3 w-3" />
                                                                        {group.uniqueTimes.join(
                                                                            ", ",
                                                                        )}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                )}

                                                {group.items.map(
                                                    (item, index) => {
                                                        const isUrgentActive =
                                                            item.is_urgent &&
                                                            item.status !==
                                                                "completed";
                                                        const overdueMinutes =
                                                            overdueByItemId[
                                                                item.id
                                                            ] ?? null;
                                                        const isOverdue =
                                                            overdueMinutes !==
                                                            null;
                                                        const overdueLabel =
                                                            isOverdue
                                                                ? formatOverdueDuration(
                                                                      overdueMinutes,
                                                                  )
                                                                : null;
                                                        const productAvailableStock =
                                                            availableStockByProduct[
                                                                item.product_id
                                                            ] ?? 0;
                                                        const canMarkReady =
                                                            item.status ===
                                                                "ready" ||
                                                            item.status ===
                                                                "completed" ||
                                                            productAvailableStock >=
                                                                Number(
                                                                    item.quantity ||
                                                                        0,
                                                                );

                                                        return (
                                                            <TableRow
                                                                key={
                                                                    item.id ??
                                                                    `${group.key}-${index}`
                                                                }
                                                                className={
                                                                    isOverdue
                                                                        ? "border-l-4 border-l-red-600 bg-red-500/[0.06] hover:bg-red-500/[0.11]"
                                                                        : isUrgentActive
                                                                          ? "border-l-4 border-l-mahogany bg-mahogany/10 hover:bg-mahogany/15"
                                                                          : isMultiOrder
                                                                            ? "border-l-4 border-l-walnut/50 bg-walnut/[0.04] hover:bg-walnut/[0.08]"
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
                                                                            {isOverdue && (
                                                                                <Badge
                                                                                    className="gap-1 bg-red-600 text-white hover:bg-red-600"
                                                                                    title={`Past delivery time by ${overdueLabel}`}
                                                                                >
                                                                                    <ClockAlert className="h-3 w-3" />
                                                                                    OVERDUE
                                                                                </Badge>
                                                                            )}
                                                                            {isUrgentActive && (
                                                                                <Badge className="bg-mahogany text-ivory hover:bg-mahogany">
                                                                                    URGENT
                                                                                </Badge>
                                                                            )}
                                                                        </div>
                                                                        <Link
                                                                            href={
                                                                                transactions.show(
                                                                                    item.transaction_id,
                                                                                )
                                                                                    .url
                                                                            }
                                                                            className="text-xs font-semibold text-[#7c4421] hover:underline"
                                                                        >
                                                                            {
                                                                                item
                                                                                    .transaction
                                                                                    .order_number
                                                                            }
                                                                        </Link>
                                                                    </div>
                                                                </TableCell>

                                                                {/* Customer */}
                                                                <TableCell className="align-top">
                                                                    {isMultiOrder ? (
                                                                        <span className="text-xs text-muted-foreground">
                                                                            Order{" "}
                                                                            {index +
                                                                                1}{" "}
                                                                            of{" "}
                                                                            {
                                                                                group
                                                                                    .items
                                                                                    .length
                                                                            }
                                                                        </span>
                                                                    ) : (
                                                                        <CustomerDetail
                                                                            customer={
                                                                                item
                                                                                    .transaction
                                                                                    .customer
                                                                            }
                                                                        />
                                                                    )}
                                                                </TableCell>

                                                                {/* Item & Notes */}
                                                                <TableCell className="align-top">
                                                                    <div className="flex flex-col gap-1.5">
                                                                        <div className="font-medium">
                                                                            {
                                                                                item.quantity
                                                                            }{" "}
                                                                            &times;{" "}
                                                                            {
                                                                                item.product_name
                                                                            }
                                                                        </div>

                                                                        {isUrgentActive &&
                                                                            productAvailableStock >
                                                                                0 && (
                                                                                <span className="inline-flex w-fit items-center rounded-md bg-roast/12 px-2 py-0.5 text-xs font-medium text-roast dark:text-[#e6cfbc]">
                                                                                    Stock
                                                                                    Free:{" "}
                                                                                    {
                                                                                        productAvailableStock
                                                                                    }
                                                                                </span>
                                                                            )}

                                                                        {item.memo ? (
                                                                            <EditOrderItem
                                                                                order={
                                                                                    item
                                                                                }
                                                                                trigger={
                                                                                    <button
                                                                                        type="button"
                                                                                        className="group flex max-w-[240px] items-start gap-1.5 rounded-md px-1 py-0.5 -ml-1 text-left text-xs text-muted-foreground whitespace-normal break-words transition hover:bg-muted"
                                                                                        title="Click to edit memo"
                                                                                    >
                                                                                        <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-caramel" />
                                                                                        <span className="group-hover:text-foreground">
                                                                                            {
                                                                                                item.memo
                                                                                            }
                                                                                        </span>
                                                                                    </button>
                                                                                }
                                                                            />
                                                                        ) : (
                                                                            <EditOrderItem
                                                                                order={
                                                                                    item
                                                                                }
                                                                                trigger={
                                                                                    <button
                                                                                        type="button"
                                                                                        className="inline-flex w-fit items-center gap-1 rounded-md text-[11px] font-medium text-muted-foreground/80 transition hover:text-foreground"
                                                                                    >
                                                                                        <StickyNote className="h-3 w-3" />
                                                                                        Add
                                                                                        memo
                                                                                    </button>
                                                                                }
                                                                            />
                                                                        )}
                                                                    </div>
                                                                </TableCell>

                                                                {/* Schedule & Address */}
                                                                <TableCell className="align-top">
                                                                    <div className="flex flex-col gap-1">
                                                                        <div
                                                                            className={`flex items-center gap-1.5 text-sm font-medium ${
                                                                                isOverdue
                                                                                    ? "text-red-600 dark:text-red-400"
                                                                                    : ""
                                                                            }`}
                                                                        >
                                                                            {isOverdue ? (
                                                                                <ClockAlert
                                                                                    className="h-3.5 w-3.5 shrink-0"
                                                                                    aria-label={`Overdue by ${overdueLabel}`}
                                                                                />
                                                                            ) : (
                                                                                <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                                                            )}
                                                                            <span>
                                                                                {
                                                                                    item.delivery_time
                                                                                }
                                                                            </span>
                                                                        </div>
                                                                        {isOverdue && (
                                                                            <span
                                                                                className="text-[11px] font-semibold text-red-600 dark:text-red-400"
                                                                                title={`Delivery time (${item.delivery_time}) has passed`}
                                                                            >
                                                                                Late by{" "}
                                                                                {
                                                                                    overdueLabel
                                                                                }
                                                                            </span>
                                                                        )}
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
                                                                    <div className="flex flex-col items-start gap-1">
                                                                        <select
                                                                            value={
                                                                                item.status
                                                                            }
                                                                            onChange={(
                                                                                e,
                                                                            ) => {
                                                                                const newStatus =
                                                                                    e
                                                                                        .target
                                                                                        .value;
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
                                                                                    item
                                                                                        .status
                                                                                ]
                                                                                    ?.className ||
                                                                                "bg-oat text-[#5c4335]"
                                                                            }`}
                                                                        >
                                                                            {Object.entries(
                                                                                statusMap,
                                                                            ).map(
                                                                                ([
                                                                                    key,
                                                                                    status,
                                                                                ]) => {
                                                                                    const isBlockedReady =
                                                                                        key ===
                                                                                            "ready" &&
                                                                                        !canMarkReady;

                                                                                    return (
                                                                                        <option
                                                                                            key={
                                                                                                key
                                                                                            }
                                                                                            value={
                                                                                                key
                                                                                            }
                                                                                            disabled={
                                                                                                isBlockedReady
                                                                                            }
                                                                                        >
                                                                                            {
                                                                                                status.label
                                                                                            }
                                                                                            {isBlockedReady
                                                                                                ? ` (${productAvailableStock} free)`
                                                                                                : ""}
                                                                                        </option>
                                                                                    );
                                                                                },
                                                                            )}
                                                                        </select>
                                                                        {item.status ===
                                                                            "ready" && (
                                                                            <span className="text-[11px] font-medium text-cinnamon dark:text-[#e6bf9f]">
                                                                                Reserved
                                                                                (
                                                                                {
                                                                                    item.quantity
                                                                                }
                                                                                )
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </TableCell>

                                                                {/* Rider */}
                                                                <TableCell className="align-top">
                                                                    {item.lalamove ? (
                                                                        <div className="flex flex-col gap-0.5 text-xs">
                                                                            <span className="font-medium">
                                                                                {item
                                                                                    .lalamove
                                                                                    .rider_name ||
                                                                                    "Assigned"}
                                                                            </span>
                                                                            {item
                                                                                .lalamove
                                                                                .contact_no && (
                                                                                <span className="text-muted-foreground">
                                                                                    {
                                                                                        item
                                                                                            .lalamove
                                                                                            .contact_no
                                                                                    }
                                                                                </span>
                                                                            )}
                                                                            {item
                                                                                .lalamove
                                                                                .memo && (
                                                                                <a
                                                                                    href={
                                                                                        item
                                                                                            .lalamove
                                                                                            .memo
                                                                                    }
                                                                                    target="_blank"
                                                                                    rel="noreferrer"
                                                                                    className="inline-flex items-center gap-1 text-[#7c4421] hover:underline"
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
                                                                        <EditOrderItem
                                                                            order={
                                                                                item
                                                                            }
                                                                        />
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
                                                                            order={
                                                                                item
                                                                            }
                                                                        />
                                                                    </div>
                                                                </TableCell>
                                                            </TableRow>
                                                        );
                                                    },
                                                )}
                                            </React.Fragment>
                                        );
                                    })}
                                            </React.Fragment>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* Spacer so the bottom row stays clear of the floating stock card */}
                {showFloatingStock && productCounts.length > 0 && (
                    <div className="h-20" aria-hidden="true" />
                )}
            </div>

            {/* Light Floating Stock Bar (shown when scrolled past stock cards) */}
            {showFloatingStock && productCounts.length > 0 && (
                <div className="fixed bottom-4 left-1/2 z-40 max-w-[calc(100vw-2rem)] -translate-x-1/2">
                    {floatingStockMinimized ? (
                        <button
                            type="button"
                            onClick={() => setFloatingStockMinimized(false)}
                            className="inline-flex items-center gap-2 rounded-full border border-[#E2D5BA] bg-ivory/95 px-4 py-2 text-xs font-semibold text-espresso shadow-[0_10px_30px_-10px_rgba(35,13,11,0.2)] backdrop-blur-md transition hover:bg-oat"
                        >
                            <Package className="h-3.5 w-3.5 text-cinnamon" />
                            Show Stock ({productCounts.length})
                        </button>
                    ) : (
                        <div className="flex items-center gap-2 rounded-2xl border border-[#E2D5BA] bg-ivory/95 px-3 py-2 text-espresso shadow-[0_12px_32px_-10px_rgba(35,13,11,0.22)] backdrop-blur-md">
                            <button
                                type="button"
                                onClick={scrollToStock}
                                title="Scroll up to Ready Stock cards"
                                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-oat px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-roast transition hover:bg-latte"
                            >
                                <Package className="h-3.5 w-3.5 text-cinnamon" />
                                <span className="hidden sm:inline">Stock</span>
                                <ArrowUp className="h-3 w-3" />
                            </button>

                            <div className="flex max-w-[calc(100vw-11rem)] items-center gap-1.5 overflow-x-auto sm:max-w-[70vw]">
                                {productCounts.map((product) => {
                                    const total = Number(
                                        product.total_quantity || 0,
                                    );
                                    const completed = Number(
                                        product.completed_quantity || 0,
                                    );
                                    const remaining = Math.max(
                                        0,
                                        total - completed,
                                    );
                                    const readyQty = Number(
                                        product.ready_quantity || 0,
                                    );
                                    const reservedQty = Number(
                                        product.reserved_quantity || 0,
                                    );
                                    const availableQty = Math.max(
                                        0,
                                        readyQty - reservedQty,
                                    );

                                    return (
                                        <button
                                            key={product.product_id}
                                            type="button"
                                            onClick={scrollToStock}
                                            title={`${product.product_name} — In stock: ${readyQty} | Reserved: ${reservedQty} | Available: ${availableQty} | Remaining: ${remaining}`}
                                            className={`flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition hover:bg-oat/80 ${
                                                remaining === 0
                                                    ? "border-[#b89c8a]/60 bg-[#e6d8cc]/50"
                                                    : availableQty > 0
                                                      ? "border-[#E2D5BA] bg-cream/70"
                                                      : "border-[#cf8a78]/60 bg-[#f5ddd6]/40"
                                            }`}
                                        >
                                            <div className="leading-tight">
                                                <div className="max-w-[110px] truncate text-[11px] font-semibold text-espresso">
                                                    {product.product_name}
                                                </div>
                                                <div className="text-[10px] text-muted-foreground">
                                                    {readyQty} stk
                                                    {reservedQty > 0
                                                        ? ` · ${reservedQty} res`
                                                        : ""}
                                                </div>
                                            </div>
                                            <span
                                                className={`inline-flex min-w-[26px] items-center justify-center rounded-lg px-1.5 py-0.5 text-xs font-bold ${
                                                    remaining === 0
                                                        ? "bg-roast/15 text-roast"
                                                        : availableQty > 0
                                                          ? "bg-cinnamon/15 text-cinnamon"
                                                          : "bg-mahogany/15 text-mahogany"
                                                }`}
                                            >
                                                {availableQty}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                onClick={() => setFloatingStockMinimized(true)}
                                title="Hide floating stock bar"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-oat hover:text-espresso"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </AppLayout>
    );
};

export default LalamovePage;
