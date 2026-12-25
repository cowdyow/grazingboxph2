import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { OrderItemTypes } from "@/types/order_items";
import {
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    Flame,
    LayoutGrid,
    ListOrdered,
    PackageCheck,
    X,
} from "lucide-react";
import React, { useMemo, useState } from "react";

type SlotProduct = {
    productId: number;
    productName: string;
    total: number;
    completed: number;
    reserved: number;
    remaining: number;
    stockAllocated: number;
    toMake: number;
    hasUrgent: boolean;
};

type TimeSlot = {
    timeLabel: string;
    minutes: number;
    orderCount: number;
    totalBoxes: number;
    completedBoxes: number;
    remainingBoxes: number;
    stockAllocatedBoxes: number;
    toMakeBoxes: number;
    cumulativeBoxes: number;
    hasUrgent: boolean;
    priority: number | null;
    products: SlotProduct[];
};

type Props = {
    orders: OrderItemTypes[];
    readyStockByProduct: Record<number, number>;
    selectedTime: string | null;
    onSelectTime: (time: string | null) => void;
    isFilteredBySearch?: boolean;
};

type ViewMode = "flow" | "matrix";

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

function formatSlotLabel(timeLabel: string): string {
    return timeLabel.replace(/:00\s+/i, " ");
}

const PrepFlow: React.FC<Props> = ({
    orders,
    readyStockByProduct,
    selectedTime,
    onSelectTime,
    isFilteredBySearch = false,
}) => {
    const [viewMode, setViewMode] = useState<ViewMode>("flow");
    const [collapsed, setCollapsed] = useState(false);

    const schedule = useMemo(() => {
        const slotMap = new Map<
            string,
            {
                timeLabel: string;
                minutes: number;
                orderCount: number;
                totalBoxes: number;
                completedBoxes: number;
                hasUrgent: boolean;
                productMap: Map<number, SlotProduct>;
            }
        >();

        for (const item of orders) {
            const label = item.delivery_time?.trim() || "No time";
            const minutes = parseTimeToMinutes(item.delivery_time);
            const qty = Number(item.quantity || 0);
            const isCompleted = item.status === "completed";
            const isReserved = item.status === "ready";
            const isUrgentActive = Boolean(item.is_urgent && !isCompleted);

            let slot = slotMap.get(label);
            if (!slot) {
                slot = {
                    timeLabel: label,
                    minutes,
                    orderCount: 0,
                    totalBoxes: 0,
                    completedBoxes: 0,
                    hasUrgent: false,
                    productMap: new Map(),
                };
                slotMap.set(label, slot);
            }

            slot.orderCount += 1;
            slot.totalBoxes += qty;
            if (isCompleted) slot.completedBoxes += qty;
            if (isUrgentActive) slot.hasUrgent = true;

            const existingProduct = slot.productMap.get(item.product_id);
            if (existingProduct) {
                existingProduct.total += qty;
                if (isCompleted) existingProduct.completed += qty;
                if (isReserved) existingProduct.reserved += qty;
                existingProduct.remaining = Math.max(
                    0,
                    existingProduct.total - existingProduct.completed,
                );
                if (isUrgentActive) existingProduct.hasUrgent = true;
            } else {
                const completed = isCompleted ? qty : 0;
                slot.productMap.set(item.product_id, {
                    productId: item.product_id,
                    productName: item.product_name || "Unknown",
                    total: qty,
                    completed,
                    reserved: isReserved ? qty : 0,
                    remaining: Math.max(0, qty - completed),
                    stockAllocated: 0,
                    toMake: 0,
                    hasUrgent: isUrgentActive,
                });
            }
        }

        // Pass 1: Allocate ready stock to already-reserved ("ready") orders first.
        const stockPool: Record<number, number> = {};
        for (const [productId, qty] of Object.entries(readyStockByProduct)) {
            stockPool[Number(productId)] = Math.max(0, Number(qty || 0));
        }

        const sortedRaw = Array.from(slotMap.values()).sort(
            (a, b) => a.minutes - b.minutes || a.timeLabel.localeCompare(b.timeLabel),
        );

        for (const raw of sortedRaw) {
            for (const product of raw.productMap.values()) {
                if (product.reserved <= 0) continue;
                const available = stockPool[product.productId] ?? 0;
                const allocated = Math.min(product.reserved, available);
                stockPool[product.productId] = available - allocated;
                product.stockAllocated = allocated;
            }
        }

        // Pass 2: Allocate remaining unreserved stock chronologically (FIFO).
        let cumulative = 0;
        let nextPriority = 1;

        const slots: TimeSlot[] = sortedRaw.map((raw) => {
            const products = Array.from(raw.productMap.values()).sort((a, b) =>
                a.productName.localeCompare(b.productName),
            );

            let stockAllocatedBoxes = 0;
            let toMakeBoxes = 0;

            for (const product of products) {
                const available = stockPool[product.productId] ?? 0;
                const uncovered = Math.max(
                    0,
                    product.remaining - product.stockAllocated,
                );
                const allocated = Math.min(uncovered, available);
                stockPool[product.productId] = available - allocated;

                product.stockAllocated += allocated;
                product.toMake = Math.max(
                    0,
                    product.remaining - product.stockAllocated,
                );

                stockAllocatedBoxes += product.stockAllocated;
                toMakeBoxes += product.toMake;
            }

            const remainingBoxes = Math.max(0, raw.totalBoxes - raw.completedBoxes);
            cumulative += raw.totalBoxes;

            const priority = toMakeBoxes > 0 ? nextPriority++ : null;

            return {
                timeLabel: raw.timeLabel,
                minutes: raw.minutes,
                orderCount: raw.orderCount,
                totalBoxes: raw.totalBoxes,
                completedBoxes: raw.completedBoxes,
                remainingBoxes,
                stockAllocatedBoxes,
                toMakeBoxes,
                cumulativeBoxes: cumulative,
                hasUrgent: raw.hasUrgent,
                priority,
                products,
            };
        });

        // Build product rows for matrix view.
        const productTotalsMap = new Map<
            number,
            {
                productId: number;
                productName: string;
                total: number;
                completed: number;
                stockAllocated: number;
                toMake: number;
                byTime: Record<string, SlotProduct>;
            }
        >();

        for (const slot of slots) {
            for (const p of slot.products) {
                let row = productTotalsMap.get(p.productId);
                if (!row) {
                    row = {
                        productId: p.productId,
                        productName: p.productName,
                        total: 0,
                        completed: 0,
                        stockAllocated: 0,
                        toMake: 0,
                        byTime: {},
                    };
                    productTotalsMap.set(p.productId, row);
                }
                row.total += p.total;
                row.completed += p.completed;
                row.stockAllocated += p.stockAllocated;
                row.toMake += p.toMake;
                row.byTime[slot.timeLabel] = p;
            }
        }

        const productRows = Array.from(productTotalsMap.values()).sort((a, b) =>
            a.productName.localeCompare(b.productName),
        );

        const maxSlotBoxes = Math.max(1, ...slots.map((s) => s.totalBoxes));
        const nextSlot = slots.find((s) => s.toMakeBoxes > 0) ?? null;
        const urgentLaterSlot =
            nextSlot
                ? slots.find(
                    (s) =>
                        s.timeLabel !== nextSlot.timeLabel &&
                        s.hasUrgent &&
                        s.toMakeBoxes > 0,
                ) ?? null
                : null;
        const totalToMake = slots.reduce((sum, s) => sum + s.toMakeBoxes, 0);
        const totalStockCovered = slots.reduce(
            (sum, s) => sum + s.stockAllocatedBoxes,
            0,
        );
        const totalCompleted = slots.reduce((sum, s) => sum + s.completedBoxes, 0);
        const totalBoxes = slots.reduce((sum, s) => sum + s.totalBoxes, 0);

        return {
            slots,
            productRows,
            maxSlotBoxes,
            nextSlot,
            urgentLaterSlot,
            totalToMake,
            totalStockCovered,
            totalCompleted,
            totalBoxes,
        };
    }, [orders, readyStockByProduct]);

    if (orders.length === 0) {
        return null;
    }

    const toggleTime = (timeLabel: string) => {
        onSelectTime(selectedTime === timeLabel ? null : timeLabel);
    };

    return (
        <Card className="overflow-hidden bg-card shadow-sm">
            <CardHeader className="border-b pb-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="flex items-center gap-2 text-lg font-bold">
                                <Clock className="h-5 w-5 text-primary" />
                                Prep Flow &amp; Priority Schedule
                            </CardTitle>
                            <Badge variant="secondary" className="text-xs">
                                {schedule.slots.length}{" "}
                                {schedule.slots.length === 1 ? "slot" : "slots"}
                            </Badge>
                            {selectedTime && (
                                <button
                                    type="button"
                                    onClick={() => onSelectTime(null)}
                                    className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/20"
                                >
                                    Filtered: {selectedTime}
                                    <X className="h-3 w-3" />
                                </button>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Work in order from earliest delivery time to latest.
                            Reserved (Ready) orders hold stock first, then remaining stock covers the earliest slots.
                            {isFilteredBySearch
                                ? " Showing schedule for current search results."
                                : ""}
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === "flow" ? "default" : "ghost"}
                                className="h-7 gap-1.5 px-2.5 text-xs"
                                onClick={() => setViewMode("flow")}
                            >
                                <ListOrdered className="h-3.5 w-3.5" />
                                Timeline Flow
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === "matrix" ? "default" : "ghost"}
                                className="h-7 gap-1.5 px-2.5 text-xs"
                                onClick={() => setViewMode("matrix")}
                            >
                                <LayoutGrid className="h-3.5 w-3.5" />
                                By Product
                            </Button>
                        </div>

                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1 px-2.5 text-xs"
                            onClick={() => setCollapsed((prev) => !prev)}
                            title={collapsed ? "Expand schedule" : "Collapse schedule"}
                        >
                            {collapsed ? (
                                <>
                                    <ChevronDown className="h-3.5 w-3.5" />
                                    Show
                                </>
                            ) : (
                                <>
                                    <ChevronUp className="h-3.5 w-3.5" />
                                    Hide
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </CardHeader>

            {!collapsed && (
                <CardContent className="space-y-5 pt-5">
                    {/* Priority Callout Banner */}
                    {schedule.nextSlot ? (
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-xl border border-caramel/40 bg-caramel/10 p-4">
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-caramel/20 text-caramel dark:text-[#efc492]">
                                    {schedule.nextSlot.hasUrgent ? (
                                        <AlertTriangle className="h-5 w-5 text-mahogany" />
                                    ) : (
                                        <Flame className="h-5 w-5" />
                                    )}
                                </div>
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-semibold uppercase tracking-wider text-[#6e3e14] dark:text-[#efc492]">
                                            Work Next &mdash; Priority #1
                                        </span>
                                        <Badge
                                            variant="secondary"
                                            className="bg-background font-semibold"
                                        >
                                            Due {schedule.nextSlot.timeLabel}
                                        </Badge>
                                        {schedule.nextSlot.hasUrgent && (
                                            <Badge className="bg-mahogany text-ivory hover:bg-mahogany">
                                                URGENT
                                            </Badge>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
                                        {schedule.nextSlot.products
                                            .filter((p) => p.toMake > 0)
                                            .map((p) => (
                                                <span
                                                    key={p.productId}
                                                    className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-xs font-semibold"
                                                >
                                                    {p.toMake} &times;{" "}
                                                    {p.productName}
                                                </span>
                                            ))}
                                        {schedule.nextSlot.stockAllocatedBoxes >
                                            0 && (
                                                <span className="text-xs font-normal text-muted-foreground">
                                                    (+
                                                    {
                                                        schedule.nextSlot
                                                            .stockAllocatedBoxes
                                                    }{" "}
                                                    already from stock)
                                                </span>
                                            )}
                                    </div>
                                    {schedule.urgentLaterSlot && (
                                        <p className="text-xs text-mahogany dark:text-[#e6a496]">
                                            Heads up: there is also an urgent order
                                            at{" "}
                                            <button
                                                type="button"
                                                className="font-semibold underline"
                                                onClick={() =>
                                                    toggleTime(
                                                        schedule.urgentLaterSlot!
                                                            .timeLabel,
                                                    )
                                                }
                                            >
                                                {schedule.urgentLaterSlot.timeLabel}
                                            </button>
                                            .
                                        </p>
                                    )}
                                </div>
                            </div>

                            <Button
                                type="button"
                                size="sm"
                                variant={
                                    selectedTime === schedule.nextSlot.timeLabel
                                        ? "secondary"
                                        : "default"
                                }
                                className="shrink-0 gap-1.5"
                                onClick={() =>
                                    toggleTime(schedule.nextSlot!.timeLabel)
                                }
                            >
                                {selectedTime === schedule.nextSlot.timeLabel
                                    ? "Showing Orders"
                                    : "View Orders"}
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-3 rounded-xl border border-roast/40 bg-roast/10 p-4">
                            {schedule.totalStockCovered > 0 ? (
                                <PackageCheck className="h-5 w-5 shrink-0 text-cinnamon" />
                            ) : (
                                <CheckCircle2 className="h-5 w-5 shrink-0 text-roast" />
                            )}
                            <div className="text-sm font-medium">
                                {schedule.totalStockCovered > 0
                                    ? `All ${schedule.totalStockCovered} remaining boxes are covered by Ready Stock — ready to pack and dispatch.`
                                    : `All ${schedule.totalBoxes} boxes for this day are completed!`}
                            </div>
                        </div>
                    )}

                    {/* Legend */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <div className="flex flex-wrap items-center gap-4">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-sm bg-caramel" />
                                To Make ({schedule.totalToMake})
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-sm bg-cinnamon" />
                                From Ready Stock ({schedule.totalStockCovered})
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-sm bg-roast" />
                                Completed ({schedule.totalCompleted})
                            </span>
                        </div>
                        <span>Click any time slot to filter the Order Queue below</span>
                    </div>

                    {viewMode === "flow" ? (
                        <div className="space-y-5">
                            {/* Stacked Bar Graph by Time Slot */}
                            <div className="overflow-x-auto rounded-xl border bg-muted/20 p-4">
                                <div className="flex min-w-max items-end justify-start gap-4 sm:min-w-0 sm:justify-around">
                                    {schedule.slots.map((slot) => {
                                        const isSelected =
                                            selectedTime === slot.timeLabel;
                                        const isNext =
                                            schedule.nextSlot?.timeLabel ===
                                            slot.timeLabel;
                                        const heightPct =
                                            (slot.totalBoxes /
                                                schedule.maxSlotBoxes) *
                                            100;
                                        const completedPct =
                                            slot.totalBoxes > 0
                                                ? (slot.completedBoxes /
                                                    slot.totalBoxes) *
                                                100
                                                : 0;
                                        const stockPct =
                                            slot.totalBoxes > 0
                                                ? (slot.stockAllocatedBoxes /
                                                    slot.totalBoxes) *
                                                100
                                                : 0;
                                        const toMakePct =
                                            slot.totalBoxes > 0
                                                ? (slot.toMakeBoxes /
                                                    slot.totalBoxes) *
                                                100
                                                : 0;

                                        return (
                                            <button
                                                key={slot.timeLabel}
                                                type="button"
                                                onClick={() =>
                                                    toggleTime(slot.timeLabel)
                                                }
                                                className={`group flex min-w-[76px] flex-col items-center gap-2 rounded-xl p-2 transition-all hover:bg-muted/60 ${isSelected
                                                    ? "bg-primary/10 ring-2 ring-primary"
                                                    : ""
                                                    }`}
                                                title={`${slot.timeLabel}: ${slot.totalBoxes} box(es) (${slot.toMakeBoxes} to make, ${slot.stockAllocatedBoxes} from stock, ${slot.completedBoxes} completed)`}
                                            >
                                                {/* Box Count Label */}
                                                <div className="flex items-center gap-1 text-xs font-bold">
                                                    {slot.hasUrgent && (
                                                        <span className="h-2 w-2 rounded-full bg-mahogany" />
                                                    )}
                                                    <span>
                                                        {slot.totalBoxes}{" "}
                                                        {slot.totalBoxes === 1
                                                            ? "box"
                                                            : "boxes"}
                                                    </span>
                                                </div>

                                                {/* Vertical Bar Container */}
                                                <div className="relative flex h-36 w-11 items-end overflow-hidden rounded-lg bg-muted/60 p-0.5">
                                                    <div
                                                        className={`flex w-full flex-col-reverse overflow-hidden rounded-md transition-all ${isNext
                                                            ? "ring-2 ring-caramel/70"
                                                            : ""
                                                            }`}
                                                        style={{
                                                            height: `${Math.max(
                                                                12,
                                                                heightPct,
                                                            )}%`,
                                                        }}
                                                    >
                                                        {completedPct > 0 && (
                                                            <div
                                                                className="w-full bg-roast transition-all"
                                                                style={{
                                                                    height: `${completedPct}%`,
                                                                }}
                                                            />
                                                        )}
                                                        {stockPct > 0 && (
                                                            <div
                                                                className="w-full bg-cinnamon transition-all"
                                                                style={{
                                                                    height: `${stockPct}%`,
                                                                }}
                                                            />
                                                        )}
                                                        {toMakePct > 0 && (
                                                            <div
                                                                className={`w-full transition-all ${slot.hasUrgent
                                                                    ? "bg-mahogany"
                                                                    : "bg-caramel"
                                                                    }`}
                                                                style={{
                                                                    height: `${toMakePct}%`,
                                                                }}
                                                            />
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Time & Priority */}
                                                <div className="flex flex-col items-center gap-0.5 text-center leading-tight">
                                                    <span className="text-xs font-semibold">
                                                        {formatSlotLabel(
                                                            slot.timeLabel,
                                                        )}
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground">
                                                        {slot.toMakeBoxes > 0
                                                            ? `Make ${slot.toMakeBoxes}`
                                                            : slot.stockAllocatedBoxes >
                                                                0
                                                                ? "Stock ready"
                                                                : "Done"}
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground/70">
                                                        {slot.cumulativeBoxes}{" "}
                                                        box.
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Step-by-Step Priority Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                {schedule.slots.map((slot) => {
                                    const isSelected =
                                        selectedTime === slot.timeLabel;
                                    const isDone = slot.remainingBoxes === 0;
                                    const isStockReady =
                                        !isDone && slot.toMakeBoxes === 0;
                                    const isNext = slot.priority === 1;
                                    const donePct =
                                        slot.totalBoxes > 0
                                            ? Math.min(
                                                100,
                                                ((slot.completedBoxes +
                                                    slot.stockAllocatedBoxes) /
                                                    slot.totalBoxes) *
                                                100,
                                            )
                                            : 0;

                                    return (
                                        <button
                                            key={slot.timeLabel}
                                            type="button"
                                            onClick={() =>
                                                toggleTime(slot.timeLabel)
                                            }
                                            className={`flex flex-col gap-3 rounded-xl border p-4 text-left transition-all hover:shadow-sm ${isSelected
                                                ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                                                : isDone
                                                    ? "border-l-4 border-l-roast bg-card opacity-85 hover:opacity-100"
                                                    : isStockReady
                                                        ? "border-l-4 border-l-cinnamon bg-card"
                                                        : slot.hasUrgent
                                                            ? "border-l-4 border-l-mahogany bg-mahogany/5"
                                                            : isNext
                                                                ? "border-l-4 border-l-caramel bg-caramel/10"
                                                                : "border-l-4 border-l-walnut bg-card"
                                                }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <div className="flex items-center gap-1.5 text-base font-bold">
                                                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                                        {slot.timeLabel}
                                                    </div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {slot.totalBoxes}{" "}
                                                        {slot.totalBoxes === 1
                                                            ? "box"
                                                            : "boxes"}{" "}
                                                        &middot;{" "}
                                                        {slot.orderCount}{" "}
                                                        {slot.orderCount === 1
                                                            ? "order"
                                                            : "orders"}
                                                    </div>
                                                </div>

                                                {isDone ? (
                                                    <Badge className="bg-roast text-ivory hover:bg-roast">
                                                        Done
                                                    </Badge>
                                                ) : isStockReady ? (
                                                    <Badge className="bg-cinnamon text-ivory hover:bg-cinnamon">
                                                        Ready
                                                    </Badge>
                                                ) : slot.hasUrgent ? (
                                                    <Badge className="bg-mahogany text-ivory hover:bg-mahogany">
                                                        #{slot.priority} Urgent
                                                    </Badge>
                                                ) : isNext ? (
                                                    <Badge className="bg-caramel text-ivory hover:bg-caramel">
                                                        #1 Next
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="secondary">
                                                        #{slot.priority}
                                                    </Badge>
                                                )}
                                            </div>

                                            {/* Progress bar */}
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className={`h-full rounded-full transition-all ${isDone
                                                        ? "bg-roast"
                                                        : isStockReady
                                                            ? "bg-cinnamon"
                                                            : slot.hasUrgent
                                                                ? "bg-mahogany"
                                                                : "bg-caramel"
                                                        }`}
                                                    style={{
                                                        width: `${donePct}%`,
                                                    }}
                                                />
                                            </div>

                                            {/* Products to finish in this slot */}
                                            <div className="space-y-1.5">
                                                {slot.products.map((p) => (
                                                    <div
                                                        key={p.productId}
                                                        className="flex items-center justify-between gap-2 text-xs"
                                                    >
                                                        <span className="truncate font-medium">
                                                            {p.total} &times;{" "}
                                                            {p.productName}
                                                        </span>
                                                        {p.remaining === 0 ? (
                                                            <span className="shrink-0 font-semibold text-roast dark:text-[#e6cfbc]">
                                                                Done
                                                            </span>
                                                        ) : p.toMake === 0 ? (
                                                            <span className="shrink-0 font-semibold text-cinnamon dark:text-[#e6bf9f]">
                                                                Stock{" "}
                                                                {
                                                                    p.stockAllocated
                                                                }
                                                            </span>
                                                        ) : (
                                                            <span
                                                                className={`shrink-0 font-semibold ${p.hasUrgent
                                                                    ? "text-mahogany dark:text-[#e6a496]"
                                                                    : "text-caramel dark:text-[#efc492]"
                                                                    }`}
                                                            >
                                                                Make {p.toMake}
                                                                {p.stockAllocated >
                                                                    0
                                                                    ? ` (+${p.stockAllocated} ready)`
                                                                    : ""}
                                                            </span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        /* Matrix View: Products × Time Slots */
                        <div className="overflow-x-auto rounded-xl border">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                                        <TableHead className="sticky left-0 z-10 bg-muted/40 text-xs uppercase tracking-wider">
                                            Product
                                        </TableHead>
                                        {schedule.slots.map((slot) => {
                                            const isSelected =
                                                selectedTime === slot.timeLabel;
                                            return (
                                                <TableHead
                                                    key={slot.timeLabel}
                                                    className={`cursor-pointer text-center text-xs transition-colors hover:bg-muted/70 ${isSelected
                                                        ? "bg-primary/15 text-primary"
                                                        : ""
                                                        }`}
                                                    onClick={() =>
                                                        toggleTime(
                                                            slot.timeLabel,
                                                        )
                                                    }
                                                >
                                                    <div className="flex flex-col items-center gap-0.5">
                                                        <span className="font-semibold">
                                                            {formatSlotLabel(
                                                                slot.timeLabel,
                                                            )}
                                                        </span>
                                                        {slot.priority !==
                                                            null && (
                                                                <span
                                                                    className={`text-[10px] font-medium ${slot.hasUrgent
                                                                        ? "text-mahogany"
                                                                        : slot.priority ===
                                                                            1
                                                                            ? "text-caramel"
                                                                            : "text-muted-foreground"
                                                                        }`}
                                                                >
                                                                    #{slot.priority}
                                                                </span>
                                                            )}
                                                    </div>
                                                </TableHead>
                                            );
                                        })}
                                        <TableHead className="text-center text-xs uppercase tracking-wider">
                                            Total
                                        </TableHead>
                                        <TableHead className="text-center text-xs uppercase tracking-wider">
                                            Stock
                                        </TableHead>
                                        <TableHead className="text-center text-xs uppercase tracking-wider">
                                            To Make
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>

                                <TableBody>
                                    {schedule.productRows.map((row) => (
                                        <TableRow key={row.productId}>
                                            <TableCell className="sticky left-0 z-10 bg-card font-semibold">
                                                {row.productName}
                                            </TableCell>
                                            {schedule.slots.map((slot) => {
                                                const cell =
                                                    row.byTime[slot.timeLabel];
                                                const isSelected =
                                                    selectedTime ===
                                                    slot.timeLabel;

                                                return (
                                                    <TableCell
                                                        key={slot.timeLabel}
                                                        onClick={() =>
                                                            cell &&
                                                            toggleTime(
                                                                slot.timeLabel,
                                                            )
                                                        }
                                                        className={`text-center ${cell
                                                            ? "cursor-pointer hover:bg-muted/50"
                                                            : ""
                                                            } ${isSelected
                                                                ? "bg-primary/10"
                                                                : ""
                                                            }`}
                                                    >
                                                        {cell ? (
                                                            <span
                                                                className={`inline-flex min-w-[28px] items-center justify-center rounded-md px-2 py-0.5 text-xs font-bold ${cell.remaining ===
                                                                    0
                                                                    ? "bg-roast/15 text-roast dark:text-[#e6cfbc]"
                                                                    : cell.toMake ===
                                                                        0
                                                                        ? "bg-cinnamon/15 text-cinnamon dark:text-[#e6bf9f]"
                                                                        : cell.hasUrgent
                                                                            ? "bg-mahogany/15 text-mahogany dark:text-[#e6a496]"
                                                                            : "bg-caramel/15 text-caramel dark:text-[#efc492]"
                                                                    }`}
                                                            >
                                                                {cell.total}
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground/40">
                                                                &mdash;
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                );
                                            })}
                                            <TableCell className="text-center font-bold">
                                                {row.total}
                                            </TableCell>
                                            <TableCell className="text-center font-semibold text-cinnamon dark:text-[#e6bf9f]">
                                                {row.stockAllocated}
                                            </TableCell>
                                            <TableCell
                                                className={`text-center font-bold ${row.toMake > 0
                                                    ? "text-caramel dark:text-[#efc492]"
                                                    : "text-roast dark:text-[#e6cfbc]"
                                                    }`}
                                            >
                                                {row.toMake}
                                            </TableCell>
                                        </TableRow>
                                    ))}

                                    {/* Slot Totals Row */}
                                    <TableRow className="bg-muted/30 font-bold hover:bg-muted/30">
                                        <TableCell className="sticky left-0 z-10 bg-muted/30 text-xs uppercase tracking-wider">
                                            Total Due
                                        </TableCell>
                                        {schedule.slots.map((slot) => (
                                            <TableCell
                                                key={slot.timeLabel}
                                                className="text-center text-xs"
                                            >
                                                <div>{slot.totalBoxes}</div>
                                                <div className="text-[10px] font-normal text-muted-foreground">
                                                    {slot.cumulativeBoxes} box.
                                                </div>
                                            </TableCell>
                                        ))}
                                        <TableCell className="text-center">
                                            {schedule.totalBoxes}
                                        </TableCell>
                                        <TableCell className="text-center text-cinnamon dark:text-[#e6bf9f]">
                                            {schedule.totalStockCovered}
                                        </TableCell>
                                        <TableCell
                                            className={`text-center ${schedule.totalToMake > 0
                                                ? "text-caramel dark:text-[#efc492]"
                                                : "text-roast dark:text-[#e6cfbc]"
                                                }`}
                                        >
                                            {schedule.totalToMake}
                                        </TableCell>
                                    </TableRow>
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            )}
        </Card>
    );
};

export default PrepFlow;
