import { Badge } from "@/components/ui/badge";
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
import { BreadcrumbItem } from "@/types";
import { ProductProps } from "@/types/product";
import { Head } from "@inertiajs/react";
import { Package, PhilippinePeso, Search, Tags, X } from "lucide-react";
import React, { useMemo, useState } from "react";
import AddProduct from "./components/add-product";
import DeleteProduct from "./components/delete-product";
import EditProduct from "./components/edit-product";

type Props = {
    products: {
        data: ProductProps[];
        meta?: any;
        links?: any;
    };
};

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: "Dashboard",
        href: dashboard().url,
    },
    {
        title: "Products",
        href: "/products",
    },
];

const ProductsPage: React.FC<Props> = ({ products }) => {
    const [search, setSearch] = useState("");

    const stats = useMemo(() => {
        const list = products.data;
        const count = list.length;
        const prices = list.map((p) => Number(p.price || 0));
        const avgPrice =
            count > 0 ? prices.reduce((s, p) => s + p, 0) / count : 0;
        const minPrice = count > 0 ? Math.min(...prices) : 0;
        const maxPrice = count > 0 ? Math.max(...prices) : 0;

        return { count, avgPrice, minPrice, maxPrice };
    }, [products.data]);

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return products.data;

        return products.data.filter(
            (p) =>
                p.name?.toLowerCase().includes(q) ||
                p.description?.toLowerCase().includes(q),
        );
    }, [products.data, search]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Products" />

            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">
                            Products Catalog
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Manage product parameters, descriptions, and pricing
                        </p>
                    </div>
                    <AddProduct />
                </div>

                {/* 3 Subtle KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card className="border-t-4 border-t-indigo-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Total Products
                                </span>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500">
                                    <Package className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold">
                                {stats.count}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Active catalog items
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-emerald-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Average Price
                                </span>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                                    <PhilippinePeso className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                                ₱
                                {stats.avgPrice.toLocaleString(undefined, {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Mean box price
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-sky-500 bg-card shadow-sm">
                        <CardContent className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Price Range
                                </span>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-500">
                                    <Tags className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-2xl font-bold text-sky-600 dark:text-sky-400">
                                ₱{stats.minPrice.toLocaleString()} &ndash; ₱
                                {stats.maxPrice.toLocaleString()}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Lowest to highest
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Products Table */}
                <Card className="bg-card shadow-sm overflow-hidden">
                    <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
                        <div className="flex items-center gap-3">
                            <CardTitle className="text-lg font-bold">
                                Product List
                            </CardTitle>
                            <Badge variant="secondary">
                                {filteredProducts.length} of{" "}
                                {products.data.length}
                            </Badge>
                        </div>

                        <div className="relative w-full sm:w-72">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search product name or description..."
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
                    </CardHeader>

                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40">
                                    <TableHead>Name</TableHead>
                                    <TableHead>Description</TableHead>
                                    <TableHead className="text-right">
                                        Price
                                    </TableHead>
                                    <TableHead className="text-right">
                                        Actions
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredProducts.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={4}
                                            className="py-10 text-center text-muted-foreground"
                                        >
                                            No products found
                                            {search
                                                ? ` matching "${search}"`
                                                : ""}
                                            .
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredProducts.map((item) => (
                                        <TableRow
                                            key={item.id}
                                            className="hover:bg-muted/30"
                                        >
                                            <TableCell className="font-semibold">
                                                {item.name}
                                            </TableCell>
                                            <TableCell className="max-w-md whitespace-normal text-sm text-muted-foreground">
                                                {item.description || "—"}
                                            </TableCell>
                                            <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                                                ₱
                                                {Number(
                                                    item.price,
                                                ).toLocaleString(undefined, {
                                                    minimumFractionDigits: 2,
                                                    maximumFractionDigits: 2,
                                                })}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <EditProduct
                                                        product={item}
                                                    />
                                                    <DeleteProduct
                                                        product={item}
                                                    />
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
        </AppLayout>
    );
};

export default ProductsPage;
