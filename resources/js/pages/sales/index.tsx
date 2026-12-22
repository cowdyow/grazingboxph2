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
import AppLayout from "@/layouts/app-layout";
import { dashboard } from "@/routes";
import { type BreadcrumbItem } from "@/types";
import { Head, Link, router } from "@inertiajs/react";
import {
    ArrowUpRight,
    BarChart3,
    CalendarIcon,
    Package,
    PhilippinePeso,
    Receipt,
    TrendingDown,
    TrendingUp,
    Wallet,
} from "lucide-react";
import React, { useMemo } from "react";

type ProductBreakdownItem = {
    product_name: string;
    quantity: number;
    revenue: number;
};

type TopExpenseItem = {
    name: string;
    total: number;
};

type SalesProps = {
    salesData: Record<string, Record<string, number> | number[]>;
    amountData: Record<string, number> | number[];
    expenseData?: Record<string, number> | number[];
    daysInMonth: number;
    selectedMonth: number;
    selectedYear: number;
    prevMonthRevenue?: number;
    prevMonthExpenses?: number;
    productBreakdown?: ProductBreakdownItem[];
    topExpenses?: TopExpenseItem[];
};

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: "Dashboard",
        href: dashboard().url,
    },
    {
        title: "Sales",
        href: "/sales",
    },
];

const barColors = [
    "bg-indigo-500",
    "bg-emerald-500",
    "bg-sky-500",
    "bg-amber-500",
    "bg-rose-500",
];

const SalesPage: React.FC<SalesProps> = ({
    salesData,
    amountData,
    expenseData = {},
    daysInMonth,
    selectedMonth,
    selectedYear,
    prevMonthRevenue = 0,
    prevMonthExpenses = 0,
    productBreakdown = [],
    topExpenses = [],
}) => {
    const dailyAmounts = useMemo(
        () =>
            Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const val = Array.isArray(amountData)
                    ? (amountData[day] ?? amountData[i] ?? 0)
                    : (amountData[String(day)] ?? 0);
                return Number(val || 0);
            }),
        [amountData, daysInMonth],
    );

    const dailyExpenses = useMemo(
        () =>
            Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const val = Array.isArray(expenseData)
                    ? (expenseData[day] ?? expenseData[i] ?? 0)
                    : (expenseData[String(day)] ?? 0);
                return Number(val || 0);
            }),
        [expenseData, daysInMonth],
    );

    const analytics = useMemo(() => {
        const totalRevenue = dailyAmounts.reduce((sum, v) => sum + v, 0);
        const totalExpenses = dailyExpenses.reduce((sum, v) => sum + v, 0);
        const netProfit = totalRevenue - totalExpenses;
        const profitMargin =
            totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;
        const expenseRatio =
            totalRevenue > 0
                ? Math.round((totalExpenses / totalRevenue) * 100)
                : 0;

        const prevNetProfit = prevMonthRevenue - prevMonthExpenses;
        const netGrowthPct =
            prevNetProfit !== 0
                ? Math.round(
                      ((netProfit - prevNetProfit) / Math.abs(prevNetProfit)) *
                          100,
                  )
                : null;

        const activeDays = dailyAmounts.filter((v) => v > 0).length;
        const avgPerActiveDay =
            activeDays > 0 ? totalRevenue / activeDays : 0;

        let bestDay = { day: 0, amount: 0 };
        dailyAmounts.forEach((amt, idx) => {
            if (amt > bestDay.amount) {
                bestDay = { day: idx + 1, amount: amt };
            }
        });

        const totalBoxes = Object.values(salesData).reduce((sum, days) => {
            const vals = Object.values(days);
            return sum + vals.reduce((s, q) => s + Number(q || 0), 0);
        }, 0);

        const growthPct =
            prevMonthRevenue > 0
                ? Math.round(
                      ((totalRevenue - prevMonthRevenue) / prevMonthRevenue) *
                          100,
                  )
                : null;

        const maxChartAmount = Math.max(1, ...dailyAmounts, ...dailyExpenses);

        return {
            totalRevenue,
            totalExpenses,
            netProfit,
            profitMargin,
            expenseRatio,
            netGrowthPct,
            activeDays,
            avgPerActiveDay,
            bestDay,
            totalBoxes,
            growthPct,
            maxChartAmount,
        };
    }, [
        dailyAmounts,
        dailyExpenses,
        salesData,
        prevMonthRevenue,
        prevMonthExpenses,
    ]);

    const monthLabel = new Date(
        selectedYear,
        selectedMonth - 1,
        1,
    ).toLocaleDateString("en-US", { month: "long", year: "numeric" });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Sales & Profit - ${monthLabel}`} />

            <div className="space-y-6">
                {/* Header & Month Selector */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">
                            Sales, Expenses &amp; Net Profit
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Financial performance for {monthLabel}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/expenses">
                                Manage Expenses
                                <ArrowUpRight className="ml-1.5 h-4 w-4" />
                            </Link>
                        </Button>
                        <div className="flex items-center gap-2 rounded-xl border bg-background px-3 py-1.5">
                            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                            <input
                                type="month"
                                className="bg-transparent text-sm font-medium outline-none"
                                value={`${selectedYear}-${String(selectedMonth).padStart(2, "0")}`}
                                onChange={(e) => {
                                    if (!e.target.value) return;
                                    const [year, month] =
                                        e.target.value.split("-");
                                    router.get(
                                        "/sales",
                                        {
                                            year: Number(year),
                                            month: Number(month),
                                        },
                                        { preserveState: true },
                                    );
                                }}
                            />
                        </div>
                    </div>
                </div>

                {/* Top 4 KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {/* Gross Sales */}
                    <Card className="border-t-4 border-t-emerald-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Gross Sales
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                    <PhilippinePeso className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                                ₱
                                {analytics.totalRevenue.toLocaleString(
                                    undefined,
                                    {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                    },
                                )}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                {analytics.growthPct !== null ? (
                                    <>
                                        {analytics.growthPct >= 0 ? (
                                            <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                                        ) : (
                                            <TrendingDown className="h-3.5 w-3.5 text-rose-500" />
                                        )}
                                        <span
                                            className={
                                                analytics.growthPct >= 0
                                                    ? "font-semibold text-emerald-500"
                                                    : "font-semibold text-rose-500"
                                            }
                                        >
                                            {analytics.growthPct >= 0 ? "+" : ""}
                                            {analytics.growthPct}%
                                        </span>
                                        <span>vs last month</span>
                                    </>
                                ) : (
                                    <span>No prior month data</span>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Monthly Expenses */}
                    <Card className="border-t-4 border-t-rose-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Total Expenses
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                    <Receipt className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
                                ₱
                                {analytics.totalExpenses.toLocaleString(
                                    undefined,
                                    {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                    },
                                )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                <strong className="text-foreground">
                                    {analytics.expenseRatio}%
                                </strong>{" "}
                                of gross sales
                            </div>
                        </CardContent>
                    </Card>

                    {/* Net Profit (After Expenses) */}
                    <Card
                        className={`border-t-4 bg-card shadow-sm ${
                            analytics.netProfit >= 0
                                ? "border-t-indigo-500"
                                : "border-t-rose-600"
                        }`}
                    >
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Net Profit (After Expenses)
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                    <Wallet className="h-5 w-5" />
                                </div>
                            </div>
                            <div
                                className={`text-3xl font-bold tracking-tight ${
                                    analytics.netProfit >= 0
                                        ? "text-indigo-600 dark:text-indigo-400"
                                        : "text-rose-600 dark:text-rose-400"
                                }`}
                            >
                                {analytics.netProfit < 0 ? "-" : ""}₱
                                {Math.abs(analytics.netProfit).toLocaleString(
                                    undefined,
                                    {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                    },
                                )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Margin:{" "}
                                <strong className="text-foreground">
                                    {analytics.profitMargin}%
                                </strong>
                                {analytics.netGrowthPct !== null && (
                                    <>
                                        {" "}
                                        &bull;{" "}
                                        <span
                                            className={
                                                analytics.netGrowthPct >= 0
                                                    ? "text-emerald-500 font-medium"
                                                    : "text-rose-500 font-medium"
                                            }
                                        >
                                            {analytics.netGrowthPct >= 0
                                                ? "+"
                                                : ""}
                                            {analytics.netGrowthPct}%
                                        </span>{" "}
                                        vs last mo
                                    </>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Boxes Sold & Peak Day */}
                    <Card className="border-t-4 border-t-sky-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Boxes &amp; Peak Day
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                                    <Package className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold tracking-tight">
                                {analytics.totalBoxes.toLocaleString()} boxes
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Peak:{" "}
                                <strong className="text-foreground">
                                    {analytics.bestDay.day > 0
                                        ? `Day ${analytics.bestDay.day} (₱${analytics.bestDay.amount.toLocaleString()})`
                                        : "—"}
                                </strong>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Daily Sales vs Expenses Chart */}
                <Card className="bg-card shadow-sm">
                    <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2">
                        <div className="flex items-center gap-2">
                            <BarChart3 className="h-4 w-4 text-indigo-500" />
                            <CardTitle className="text-base font-semibold">
                                Daily Sales vs. Expenses
                            </CardTitle>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                                Sales
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                                Expenses
                            </span>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex h-48 items-end gap-1 pt-4">
                            {dailyAmounts.map((salesAmt, idx) => {
                                const expAmt = dailyExpenses[idx] ?? 0;
                                const netAmt = salesAmt - expAmt;
                                const salesHeight =
                                    salesAmt > 0
                                        ? Math.max(
                                              5,
                                              Math.round(
                                                  (salesAmt /
                                                      analytics.maxChartAmount) *
                                                      100,
                                              ),
                                          )
                                        : 2;
                                const expHeight =
                                    expAmt > 0
                                        ? Math.max(
                                              5,
                                              Math.round(
                                                  (expAmt /
                                                      analytics.maxChartAmount) *
                                                      100,
                                              ),
                                          )
                                        : 2;

                                return (
                                    <div
                                        key={idx}
                                        className="group flex flex-1 flex-col items-center justify-end h-full"
                                        title={`Day ${idx + 1} — Sales: ₱${salesAmt.toLocaleString()} | Expenses: ₱${expAmt.toLocaleString()} | Net: ₱${netAmt.toLocaleString()}`}
                                    >
                                        <div className="flex w-full items-end justify-center gap-0.5 h-full">
                                            <div
                                                className={`w-1/2 rounded-t transition-all ${
                                                    salesAmt === 0
                                                        ? "bg-muted"
                                                        : "bg-emerald-500/85 group-hover:bg-emerald-500"
                                                }`}
                                                style={{
                                                    height: `${salesHeight}%`,
                                                }}
                                            />
                                            <div
                                                className={`w-1/2 rounded-t transition-all ${
                                                    expAmt === 0
                                                        ? "bg-muted/60"
                                                        : "bg-rose-500/85 group-hover:bg-rose-500"
                                                }`}
                                                style={{
                                                    height: `${expHeight}%`,
                                                }}
                                            />
                                        </div>
                                        <span className="mt-1 text-[9px] text-muted-foreground">
                                            {(idx + 1) % 2 === 1 ? idx + 1 : ""}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Product Revenue & Top Expenses */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Revenue by Product */}
                    <Card className="bg-card shadow-sm">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-base font-semibold">
                                Revenue by Product
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {productBreakdown.length === 0 ? (
                                <div className="py-8 text-center text-xs text-muted-foreground">
                                    No product sales for this month.
                                </div>
                            ) : (
                                productBreakdown.map((item, idx) => {
                                    const sharePct =
                                        analytics.totalRevenue > 0
                                            ? Math.round(
                                                  (item.revenue /
                                                      analytics.totalRevenue) *
                                                      100,
                                              )
                                            : 0;

                                    return (
                                        <div
                                            key={item.product_name}
                                            className="space-y-1"
                                        >
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-medium truncate">
                                                    {item.product_name}
                                                </span>
                                                <span className="text-muted-foreground shrink-0 ml-2">
                                                    <strong className="text-foreground">
                                                        ₱
                                                        {item.revenue.toLocaleString()}
                                                    </strong>{" "}
                                                    ({item.quantity} &bull;{" "}
                                                    {sharePct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className={`h-full rounded-full ${
                                                        barColors[
                                                            idx %
                                                                barColors.length
                                                        ]
                                                    }`}
                                                    style={{
                                                        width: `${sharePct}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </CardContent>
                    </Card>

                    {/* Top Expenses This Month */}
                    <Card className="bg-card shadow-sm">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-base font-semibold">
                                Top Expenses This Month
                            </CardTitle>
                            <Link
                                href="/expenses"
                                className="text-xs font-medium text-primary hover:underline"
                            >
                                View All &rarr;
                            </Link>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {topExpenses.length === 0 ? (
                                <div className="py-8 text-center text-xs text-muted-foreground">
                                    No expenses logged for this month.
                                </div>
                            ) : (
                                topExpenses.map((exp) => {
                                    const sharePct =
                                        analytics.totalExpenses > 0
                                            ? Math.round(
                                                  (Number(exp.total) /
                                                      analytics.totalExpenses) *
                                                      100,
                                              )
                                            : 0;

                                    return (
                                        <div
                                            key={exp.name}
                                            className="space-y-1"
                                        >
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-medium truncate">
                                                    {exp.name}
                                                </span>
                                                <span className="text-muted-foreground shrink-0 ml-2">
                                                    <strong className="text-rose-500">
                                                        ₱
                                                        {Number(
                                                            exp.total,
                                                        ).toLocaleString()}
                                                    </strong>{" "}
                                                    ({sharePct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-rose-500"
                                                    style={{
                                                        width: `${sharePct}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Product Quantities Table */}
                <Card className="bg-card shadow-sm overflow-hidden">
                    <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
                        <CardTitle className="text-base font-semibold">
                            Total Boxes by Product
                        </CardTitle>
                        <Badge variant="secondary">
                            {analytics.totalBoxes} total
                        </Badge>
                    </CardHeader>

                    <CardContent className="p-0 overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40">
                                    <TableHead className="sticky left-0 z-10 bg-card font-semibold">
                                        Product
                                    </TableHead>
                                    {Array.from(
                                        { length: daysInMonth },
                                        (_, i) => (
                                            <TableHead
                                                key={i}
                                                className="text-center text-xs"
                                            >
                                                {i + 1}
                                            </TableHead>
                                        ),
                                    )}
                                    <TableHead className="text-center font-semibold">
                                        Total
                                    </TableHead>
                                </TableRow>
                            </TableHeader>

                            <TableBody>
                                {Object.entries(salesData).map(
                                    ([productName, days]) => {
                                        const values = Object.values(days).map(
                                            (q) => Number(q || 0),
                                        );
                                        const rowTotal = values.reduce(
                                            (sum, q) => sum + q,
                                            0,
                                        );

                                        return (
                                            <TableRow key={productName}>
                                                <TableCell className="sticky left-0 z-10 bg-card font-medium">
                                                    {productName}
                                                </TableCell>
                                                {values.map((qty, index) => (
                                                    <TableCell
                                                        key={index}
                                                        className={`text-center text-xs ${
                                                            qty > 0
                                                                ? "font-semibold text-foreground"
                                                                : "text-muted-foreground"
                                                        }`}
                                                    >
                                                        {qty === 0 ? "–" : qty}
                                                    </TableCell>
                                                ))}
                                                <TableCell className="text-center font-bold">
                                                    {rowTotal}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    },
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* Daily Sales, Expenses & Net Table */}
                <Card className="bg-card shadow-sm overflow-hidden">
                    <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
                        <CardTitle className="text-base font-semibold">
                            Daily Financial Summary (PHP)
                        </CardTitle>
                        <Badge
                            variant="secondary"
                            className={
                                analytics.netProfit >= 0
                                    ? "text-indigo-600 dark:text-indigo-400"
                                    : "text-rose-600 dark:text-rose-400"
                            }
                        >
                            Net: {analytics.netProfit < 0 ? "-" : ""}₱
                            {Math.abs(analytics.netProfit).toLocaleString(
                                undefined,
                                {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                },
                            )}
                        </Badge>
                    </CardHeader>

                    <CardContent className="p-0 overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40">
                                    <TableHead className="sticky left-0 z-10 bg-card font-semibold">
                                        Metric
                                    </TableHead>
                                    {Array.from(
                                        { length: daysInMonth },
                                        (_, i) => (
                                            <TableHead
                                                key={i}
                                                className="text-center text-xs"
                                            >
                                                {i + 1}
                                            </TableHead>
                                        ),
                                    )}
                                    <TableHead className="text-center font-semibold">
                                        Total
                                    </TableHead>
                                </TableRow>
                            </TableHeader>

                            <TableBody>
                                <TableRow>
                                    <TableCell className="sticky left-0 z-10 bg-card font-medium text-emerald-600 dark:text-emerald-400">
                                        Sales
                                    </TableCell>
                                    {dailyAmounts.map((amt, index) => (
                                        <TableCell
                                            key={index}
                                            className={`text-center text-xs ${
                                                amt > 0
                                                    ? "font-semibold text-emerald-600 dark:text-emerald-400"
                                                    : "text-muted-foreground"
                                            }`}
                                        >
                                            {amt === 0
                                                ? "–"
                                                : amt.toLocaleString()}
                                        </TableCell>
                                    ))}
                                    <TableCell className="text-center font-bold text-emerald-600 dark:text-emerald-400">
                                        ₱
                                        {analytics.totalRevenue.toLocaleString()}
                                    </TableCell>
                                </TableRow>

                                <TableRow>
                                    <TableCell className="sticky left-0 z-10 bg-card font-medium text-rose-600 dark:text-rose-400">
                                        Expenses
                                    </TableCell>
                                    {dailyExpenses.map((exp, index) => (
                                        <TableCell
                                            key={index}
                                            className={`text-center text-xs ${
                                                exp > 0
                                                    ? "font-semibold text-rose-600 dark:text-rose-400"
                                                    : "text-muted-foreground"
                                            }`}
                                        >
                                            {exp === 0
                                                ? "–"
                                                : exp.toLocaleString()}
                                        </TableCell>
                                    ))}
                                    <TableCell className="text-center font-bold text-rose-600 dark:text-rose-400">
                                        ₱
                                        {analytics.totalExpenses.toLocaleString()}
                                    </TableCell>
                                </TableRow>

                                <TableRow className="bg-muted/30">
                                    <TableCell className="sticky left-0 z-10 bg-card font-bold">
                                        Net Profit
                                    </TableCell>
                                    {dailyAmounts.map((amt, index) => {
                                        const exp = dailyExpenses[index] ?? 0;
                                        const net = amt - exp;
                                        const hasActivity = amt > 0 || exp > 0;
                                        return (
                                            <TableCell
                                                key={index}
                                                className={`text-center text-xs font-semibold ${
                                                    !hasActivity
                                                        ? "text-muted-foreground"
                                                        : net >= 0
                                                          ? "text-indigo-600 dark:text-indigo-400"
                                                          : "text-rose-600 dark:text-rose-400"
                                                }`}
                                            >
                                                {!hasActivity
                                                    ? "–"
                                                    : `${net < 0 ? "-" : ""}₱${Math.abs(net).toLocaleString()}`}
                                            </TableCell>
                                        );
                                    })}
                                    <TableCell
                                        className={`text-center font-bold ${
                                            analytics.netProfit >= 0
                                                ? "text-indigo-600 dark:text-indigo-400"
                                                : "text-rose-600 dark:text-rose-400"
                                        }`}
                                    >
                                        {analytics.netProfit < 0 ? "-" : ""}₱
                                        {Math.abs(
                                            analytics.netProfit,
                                        ).toLocaleString()}
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
};

export default SalesPage;
