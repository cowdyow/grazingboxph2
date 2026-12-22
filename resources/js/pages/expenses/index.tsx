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
} from '@/components/ui/alert-dialog';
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
    DialogTrigger,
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
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Award,
    CalendarIcon,
    PencilIcon,
    PhilippinePeso,
    PlusIcon,
    Receipt,
    Tag,
    Trash2Icon,
} from 'lucide-react';
import React, { useState } from 'react';

type ExpenseItem = {
    id: number;
    name: string;
};

type Expense = {
    id: number;
    expense_item_id: number;
    price: number;
    date: string;
    expense_item?: ExpenseItem;
};

type BreakdownItem = {
    expense_item_id: number;
    name: string;
    total: number;
    count: number;
};

type Props = {
    expenses: Expense[];
    expenseItems: ExpenseItem[];
    selectedMonth: string;
    totalExpenses: number;
    breakdown: BreakdownItem[];
};

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard().url,
    },
    {
        title: 'Expenses',
        href: '/expenses',
    },
];

const barColors = [
    'bg-rose-500',
    'bg-amber-500',
    'bg-indigo-500',
    'bg-sky-500',
    'bg-emerald-500',
];

export default function ExpensesPage({
    expenses,
    expenseItems,
    selectedMonth,
    totalExpenses,
    breakdown,
}: Props) {
    const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
    const [itemDialogOpen, setItemDialogOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

    const todayStr = new Date().toISOString().slice(0, 10);

    const expenseForm = useForm({
        expense_item_id: '',
        price: '',
        date: todayStr,
    });

    const itemForm = useForm({
        name: '',
    });

    const openCreateExpense = () => {
        setEditingExpense(null);
        expenseForm.setData({
            expense_item_id: expenseItems[0]?.id?.toString() ?? '',
            price: '',
            date: todayStr,
        });
        expenseForm.clearErrors();
        setExpenseDialogOpen(true);
    };

    const openEditExpense = (expense: Expense) => {
        setEditingExpense(expense);
        expenseForm.setData({
            expense_item_id: String(expense.expense_item_id),
            price: String(expense.price),
            date: expense.date.slice(0, 10),
        });
        expenseForm.clearErrors();
        setExpenseDialogOpen(true);
    };

    const submitExpense = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingExpense) {
            expenseForm.put(`/expenses/${editingExpense.id}`, {
                onSuccess: () => {
                    setExpenseDialogOpen(false);
                    setEditingExpense(null);
                    expenseForm.reset();
                },
            });
        } else {
            expenseForm.post('/expenses', {
                onSuccess: () => {
                    setExpenseDialogOpen(false);
                    expenseForm.reset();
                },
            });
        }
    };

    const submitItem = (e: React.FormEvent) => {
        e.preventDefault();
        itemForm.post('/expense-items', {
            onSuccess: () => {
                itemForm.reset();
            },
        });
    };

    const monthLabel = new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString(
        'en-US',
        { month: 'long', year: 'numeric' },
    );

    const topCategory = breakdown[0] ?? null;

    return (
        <AppLayout /* breadcrumbs={breadcrumbs} */>
            <Head title={`Expenses - ${monthLabel}`} />

            <div className="space-y-6">
                {/* Header & Actions */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">
                            Expenses Tracker
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Log and track expenses for {monthLabel}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-2 rounded-xl border bg-background px-3 py-1.5">
                            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                            <input
                                type="month"
                                className="bg-transparent text-sm font-medium outline-none"
                                value={selectedMonth}
                                onChange={(e) => {
                                    if (!e.target.value) return;
                                    router.get(
                                        '/expenses',
                                        { month: e.target.value },
                                        { preserveState: true },
                                    );
                                }}
                            />
                        </div>

                        {/* Manage Expense Names Modal */}
                        <Dialog
                            open={itemDialogOpen}
                            onOpenChange={setItemDialogOpen}
                        >
                            <DialogTrigger asChild>
                                <Button variant="outline">
                                    <Tag className="mr-2 h-4 w-4" />
                                    Expense Names ({expenseItems.length})
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle>
                                        Manage Expense Names
                                    </DialogTitle>
                                    <DialogDescription>
                                        Add reusable expense names (e.g.
                                        Grapes, Cheese, Boxes).
                                    </DialogDescription>
                                </DialogHeader>

                                <form
                                    onSubmit={submitItem}
                                    className="flex gap-2 pt-2"
                                >
                                    <div className="flex-1">
                                        <Input
                                            placeholder="e.g. Grapes"
                                            value={itemForm.data.name}
                                            onChange={(e) =>
                                                itemForm.setData(
                                                    'name',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        {itemForm.errors.name && (
                                            <p className="mt-1 text-xs text-red-500">
                                                {itemForm.errors.name}
                                            </p>
                                        )}
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={itemForm.processing}
                                    >
                                        <PlusIcon className="mr-1.5 h-4 w-4" />
                                        Add
                                    </Button>
                                </form>

                                <div className="mt-3 max-h-60 overflow-y-auto space-y-1.5 border-t pt-3">
                                    {expenseItems.length === 0 ? (
                                        <p className="py-4 text-center text-xs text-muted-foreground">
                                            No expense names yet.
                                        </p>
                                    ) : (
                                        expenseItems.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-sm"
                                            >
                                                <span className="font-medium">
                                                    {item.name}
                                                </span>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                                    onClick={() =>
                                                        router.delete(
                                                            `/expense-items/${item.id}`,
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                    title="Delete expense name"
                                                >
                                                    <Trash2Icon className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </DialogContent>
                        </Dialog>

                        <Button onClick={openCreateExpense}>
                            <PlusIcon className="mr-2 h-4 w-4" />
                            Log Expense
                        </Button>
                    </div>
                </div>

                {/* Top 3 KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card className="border-t-4 border-t-rose-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Total Monthly Expenses
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
                                    <PhilippinePeso className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
                                ₱
                                {totalExpenses.toLocaleString(undefined, {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                For {monthLabel}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-indigo-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Entries Logged
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500">
                                    <Receipt className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold tracking-tight">
                                {expenses.length}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Across {breakdown.length}{' '}
                                {breakdown.length === 1 ? 'item' : 'items'}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-amber-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Highest Expense
                                </span>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
                                    <Award className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="truncate text-2xl font-bold tracking-tight">
                                {topCategory ? topCategory.name : '—'}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                {topCategory
                                    ? `₱${topCategory.total.toLocaleString()} (${topCategory.count}x)`
                                    : 'No expenses logged yet'}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Breakdown + Table */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Breakdown Card */}
                    <Card className="bg-card shadow-sm">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base font-semibold">
                                Breakdown by Name
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {breakdown.length === 0 ? (
                                <p className="py-6 text-center text-xs text-muted-foreground">
                                    No expenses recorded this month.
                                </p>
                            ) : (
                                breakdown.map((item, idx) => {
                                    const pct =
                                        totalExpenses > 0
                                            ? Math.round(
                                                  (item.total / totalExpenses) *
                                                      100,
                                              )
                                            : 0;

                                    return (
                                        <div
                                            key={item.expense_item_id}
                                            className="space-y-1"
                                        >
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-medium truncate">
                                                    {item.name}
                                                </span>
                                                <span className="text-muted-foreground shrink-0 ml-2">
                                                    <strong className="text-foreground">
                                                        ₱
                                                        {item.total.toLocaleString()}
                                                    </strong>{' '}
                                                    ({pct}%)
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
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </CardContent>
                    </Card>

                    {/* Expenses Table */}
                    <Card className="lg:col-span-2 bg-card shadow-sm overflow-hidden">
                        <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
                            <CardTitle className="text-base font-semibold">
                                Expense Log
                            </CardTitle>
                            <Badge variant="secondary">
                                {expenses.length} entries
                            </Badge>
                        </CardHeader>

                        <CardContent className="p-0">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-muted/40">
                                        <TableHead>Date</TableHead>
                                        <TableHead>Expense Name</TableHead>
                                        <TableHead className="text-right">
                                            Price
                                        </TableHead>
                                        <TableHead className="text-right">
                                            Actions
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {expenses.length === 0 ? (
                                        <TableRow>
                                            <TableCell
                                                colSpan={4}
                                                className="py-10 text-center text-muted-foreground"
                                            >
                                                No expenses logged for{' '}
                                                {monthLabel}.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        expenses.map((expense) => (
                                            <TableRow key={expense.id}>
                                                <TableCell className="text-sm">
                                                    {new Date(
                                                        `${expense.date.slice(0, 10)}T00:00:00`,
                                                    ).toLocaleDateString(
                                                        'en-US',
                                                        {
                                                            month: 'short',
                                                            day: 'numeric',
                                                            year: 'numeric',
                                                        },
                                                    )}
                                                </TableCell>
                                                <TableCell className="font-medium">
                                                    {expense.expense_item
                                                        ?.name ?? 'Unknown'}
                                                </TableCell>
                                                <TableCell className="text-right font-semibold text-rose-600 dark:text-rose-400">
                                                    ₱
                                                    {Number(
                                                        expense.price,
                                                    ).toLocaleString(
                                                        undefined,
                                                        {
                                                            minimumFractionDigits: 2,
                                                            maximumFractionDigits: 2,
                                                        },
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="outline"
                                                            className="h-8 w-8"
                                                            onClick={() =>
                                                                openEditExpense(
                                                                    expense,
                                                                )
                                                            }
                                                        >
                                                            <PencilIcon className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <AlertDialog>
                                                            <AlertDialogTrigger
                                                                asChild
                                                            >
                                                                <Button
                                                                    type="button"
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
                                                                        Expense?
                                                                    </AlertDialogTitle>
                                                                    <AlertDialogDescription>
                                                                        Remove{' '}
                                                                        {
                                                                            expense
                                                                                .expense_item
                                                                                ?.name
                                                                        }{' '}
                                                                        (₱
                                                                        {Number(
                                                                            expense.price,
                                                                        ).toLocaleString()}
                                                                        )?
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
                                                                                `/expenses/${expense.id}`,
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
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>

                {/* Log / Edit Expense Modal */}
                <Dialog
                    open={expenseDialogOpen}
                    onOpenChange={setExpenseDialogOpen}
                >
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>
                                {editingExpense
                                    ? 'Edit Expense'
                                    : 'Log New Expense'}
                            </DialogTitle>
                            <DialogDescription>
                                Select an expense name, enter the price, and
                                choose the date.
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={submitExpense} className="space-y-4">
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
                                    <p className="text-xs text-amber-500">
                                        Add an expense name first using &ldquo;Expense Names&rdquo;.
                                    </p>
                                )}
                                {expenseForm.errors.expense_item_id && (
                                    <p className="text-xs text-red-500">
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
                                    <p className="text-xs text-red-500">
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
                                    <p className="text-xs text-red-500">
                                        {expenseForm.errors.date}
                                    </p>
                                )}
                            </div>

                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setExpenseDialogOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={expenseForm.processing}
                                >
                                    {expenseForm.processing
                                        ? 'Saving...'
                                        : editingExpense
                                          ? 'Update Expense'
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
