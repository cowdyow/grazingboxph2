import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import transactionsRoute from "@/routes/transactions";
import { BreadcrumbItem } from "@/types";
import { TransactionTypes } from "@/types/transactions";
import { Head, Link, router } from "@inertiajs/react";
import {
    CalendarIcon,
    CheckCircle2,
    Clock,
    Eye,
    ListOrdered,
    Package,
    Search,
    Trash2Icon,
    X,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { route } from "ziggy-js";

type Props = {
    transactions: {
        data: TransactionTypes[];
    };
    selectedMonth?: string;
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: dashboard().url },
    { title: "Transactions", href: "/transactions" },
];

type StatusFilter = "all" | "Pending" | "In-Progress" | "Complete";

function getStatusBadgeClass(status: string): string {
    switch (status) {
        case "Complete":
            return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
        case "In-Progress":
            return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
        default:
            return "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300 border-zinc-500/30";
    }
}

const TransactionsPage: React.FC<Props> = ({
    transactions,
    selectedMonth = new Date().toISOString().slice(0, 7),
}) => {
    const [month, setMonth] = useState<string>(selectedMonth);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

    useEffect(() => {
        setMonth(selectedMonth);
    }, [selectedMonth]);

    const handleFilter = (value: string) => {
        setMonth(value);
        router.get(
            route("transactions.index"),
            { month: value },
            { preserveState: true, replace: true },
        );
    };

    const stats = useMemo(() => {
        const list = transactions.data;
        const totalTransactions = list.length;
        const totalBoxes = list.reduce(
            (sum, t) =>
                sum +
                (t.order_items?.reduce(
                    (s, item) => s + Number(item.quantity || 0),
                    0,
                ) ?? 0),
            0,
        );
        const completedCount = list.filter(
            (t) => t.status === "Complete",
        ).length;
        const activeCount = list.filter((t) => t.status !== "Complete").length;

        return { totalTransactions, totalBoxes, completedCount, activeCount };
    }, [transactions.data]);

    const filteredTransactions = useMemo(() => {
        const q = search.trim().toLowerCase();
        return transactions.data.filter((t) => {
            if (statusFilter !== "all" && t.status !== statusFilter) {
                return false;
            }
            if (!q) return true;

            const matchesOrder = t.order_number?.toLowerCase().includes(q);
            const matchesName = t.customer?.name?.toLowerCase().includes(q);
            const matchesUsername = t.customer?.username
                ?.toLowerCase()
                .includes(q);
            const matchesProduct = t.order_items?.some((item) =>
                item.product_name?.toLowerCase().includes(q),
            );

            return (
                matchesOrder ||
                matchesName ||
                matchesUsername ||
                matchesProduct
            );
        });
    }, [transactions.data, search, statusFilter]);

    const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleString(
        "en-US",
        {
            month: "long",
            year: "numeric",
        },
    );

    return (
        <AppLayout /* breadcrumbs={breadcrumbs} */>
            <Head title={`Transactions - ${monthLabel}`} />

            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">
                            Monthly Transactions
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Order history and item breakdown for {monthLabel}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border bg-background px-3 py-1.5">
                        <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                        <input
                            type="month"
                            value={month}
                            onChange={(e) => {
                                if (!e.target.value) return;
                                handleFilter(e.target.value);
                            }}
                            className="bg-transparent text-sm font-medium outline-none"
                        />
                    </div>
                </div>

                {/* 4 Subtle KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <Card className="border-t-4 border-t-indigo-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Transactions
                                </span>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500">
                                    <ListOrdered className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold">
                                {stats.totalTransactions}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Orders in {monthLabel}
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-sky-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Total Boxes
                                </span>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-500">
                                    <Package className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold text-sky-600 dark:text-sky-400">
                                {stats.totalBoxes}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Across all transactions
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-emerald-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Completed
                                </span>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                                    <CheckCircle2 className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                                {stats.completedCount}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Fully fulfilled orders
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-amber-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Pending / Active
                                </span>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
                                    <Clock className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold text-amber-600 dark:text-amber-400">
                                {stats.activeCount}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Awaiting completion
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Transactions Table */}
                <Card className="bg-card shadow-sm overflow-hidden">
                    <CardHeader className="space-y-4 border-b pb-4">
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <CardTitle className="text-lg font-bold">
                                    All Transactions
                                </CardTitle>
                                <Badge variant="secondary">
                                    {filteredTransactions.length} of{" "}
                                    {transactions.data.length}
                                </Badge>
                            </div>

                            <div className="relative w-full md:w-72">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search order #, customer, product..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="pl-8 pr-8"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch("")}
                                        className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            {(
                                [
                                    { key: "all", label: "All" },
                                    { key: "Pending", label: "Pending" },
                                    {
                                        key: "In-Progress",
                                        label: "In-Progress",
                                    },
                                    { key: "Complete", label: "Complete" },
                                ] as const
                            ).map((tab) => (
                                <Button
                                    key={tab.key}
                                    type="button"
                                    size="sm"
                                    variant={
                                        statusFilter === tab.key
                                            ? "default"
                                            : "outline"
                                    }
                                    className="h-7 rounded-full px-3 text-xs"
                                    onClick={() => setStatusFilter(tab.key)}
                                >
                                    {tab.label}
                                </Button>
                            ))}
                        </div>
                    </CardHeader>

                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40">
                                    <TableHead>Order #</TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead>Order Items</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Created</TableHead>
                                    <TableHead className="text-right">
                                        Actions
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredTransactions.length > 0 ? (
                                    filteredTransactions.map((item) => (
                                        <TableRow
                                            key={item.id}
                                            className="hover:bg-muted/30"
                                        >
                                            <TableCell className="align-top font-semibold">
                                                <Link
                                                    href={
                                                        transactionsRoute.show(
                                                            item.id,
                                                        ).url
                                                    }
                                                    className="text-blue-500 hover:underline"
                                                >
                                                    {item.order_number}
                                                </Link>
                                            </TableCell>

                                            <TableCell className="align-top">
                                                <div className="font-medium">
                                                    {item.customer?.name || "—"}
                                                </div>
                                                {item.customer?.username && (
                                                    <div className="text-xs text-muted-foreground">
                                                        @{item.customer.username}
                                                    </div>
                                                )}
                                            </TableCell>

                                            <TableCell className="align-top">
                                                {item.order_items &&
                                                item.order_items.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5 max-w-md">
                                                        {item.order_items.map(
                                                            (orderItem) => (
                                                                <span
                                                                    key={
                                                                        orderItem.id
                                                                    }
                                                                    className="inline-flex items-center gap-1.5 rounded-lg border bg-muted/40 px-2.5 py-1 text-xs"
                                                                    title={`Delivery: ${orderItem.delivery_date_display}`}
                                                                >
                                                                    <span
                                                                        className={`h-2 w-2 rounded-full ${
                                                                            orderItem.status ===
                                                                            "completed"
                                                                                ? "bg-emerald-500"
                                                                                : orderItem.status ===
                                                                                    "ready"
                                                                                  ? "bg-sky-500"
                                                                                  : orderItem.status ===
                                                                                      "in-progress"
                                                                                    ? "bg-amber-500"
                                                                                    : "bg-zinc-400"
                                                                        }`}
                                                                    />
                                                                    <span className="font-semibold">
                                                                        {
                                                                            orderItem.quantity
                                                                        }
                                                                        &times;
                                                                    </span>
                                                                    <span>
                                                                        {
                                                                            orderItem.product_name
                                                                        }
                                                                    </span>
                                                                </span>
                                                            ),
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">
                                                        No items
                                                    </span>
                                                )}
                                            </TableCell>

                                            <TableCell className="align-top">
                                                <Badge
                                                    variant="outline"
                                                    className={getStatusBadgeClass(
                                                        item.status,
                                                    )}
                                                >
                                                    {item.status}
                                                </Badge>
                                            </TableCell>

                                            <TableCell className="align-top text-xs text-muted-foreground">
                                                {item.created_at}
                                            </TableCell>

                                            <TableCell className="align-top text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Button
                                                        size="icon"
                                                        variant="outline"
                                                        className="h-8 w-8"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={
                                                                transactionsRoute.show(
                                                                    item.id,
                                                                ).url
                                                            }
                                                            title="View details"
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </Link>
                                                    </Button>

                                                    <AlertDialog>
                                                        <AlertDialogTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                size="icon"
                                                                variant="destructive"
                                                                className="h-8 w-8"
                                                            >
                                                                <Trash2Icon className="h-3.5 w-3.5" />
                                                            </Button>
                                                        </AlertDialogTrigger>
                                                        <AlertDialogContent>
                                                            <AlertDialogHeader>
                                                                <AlertDialogTitle>
                                                                    Delete
                                                                    Transaction
                                                                    #
                                                                    {
                                                                        item.order_number
                                                                    }
                                                                    ?
                                                                </AlertDialogTitle>
                                                                <AlertDialogDescription>
                                                                    This will
                                                                    permanently
                                                                    delete this
                                                                    transaction
                                                                    and all of
                                                                    its order
                                                                    items.
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>
                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel>
                                                                    Cancel
                                                                </AlertDialogCancel>
                                                                <AlertDialogAction
                                                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                                                    onClick={() =>
                                                                        router.delete(
                                                                            `/transactions/${item.id}`,
                                                                            {
                                                                                preserveScroll: true,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    Delete
                                                                </AlertDialogAction>
                                                            </AlertDialogFooter>
                                                        </AlertDialogContent>
                                                    </AlertDialog>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell
                                            colSpan={6}
                                            className="py-10 text-center text-muted-foreground"
                                        >
                                            No transactions found for{" "}
                                            {monthLabel}.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
};

export default TransactionsPage;
