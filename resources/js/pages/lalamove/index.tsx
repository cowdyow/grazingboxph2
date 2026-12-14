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
import { Minus, PhilippinePeso, Plus } from "lucide-react";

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


const LalamovePage: React.FC<Props> = ({ orders, productCounts, date, dailySales }) => {
const [search, setSearch] = useState("");
const [selectedDate, setSelectedDate] = useState<string>(date.slice(0, 10));
const [stockInputs, setStockInputs] = useState<Record<number, number>>({});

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

const handleSearch = () => {
    router.get(route("lalamove.index"), { search, date: selectedDate }, {
        preserveState: true,
        replace: true,
    });
};
const handleReset = () => {
    setSearch("");


    const params = new URLSearchParams(window.location.search);
    const currentDate = params.get("date") || new Date().toISOString().split("T")[0];

    setSelectedDate(currentDate);

    router.get(
        route("lalamove.index"),
        { date: currentDate, search: "" },
        { preserveState: true }
    );
};


    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Lalamove Riders" />
            
            <div className="">
                <div className="flex justify-between items-center">
                    <Input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => {
                            const date = e.target.value;
                            setSelectedDate(date);       
                            router.get(route("lalamove.index"), { date, search }, {
                                preserveState: true,
                                replace: true,
                            });
                        }}
                        className="w-auto mb-4"
                    />
                    <div className="flex gap-1">
                        <div>Sales for Today - </div>
                        <p className="flex flex-row items-center"><PhilippinePeso size={15}/>{dailySales}</p>
                    </div>
       
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4 pb-4">
                    {productCounts.map((product) => {
                        const remaining = Number(product.total_quantity) - Number(product.completed_quantity);
                        const readyQty = stockInputs[product.product_id] ?? product.ready_quantity ?? 0;
                        const toMake = Math.max(0, remaining - readyQty);

                        return (
                            <Card
                                key={product.product_id}
                                className={`p-4 space-y-2 ${remaining === 0 ? "bg-green-500 border-green-500 text-white" : "dark:bg-[#1E1F23]"}`}
                            >
                                <div className="flex justify-between items-center gap-2">
                                    <h3 className="font-semibold text-base truncate">{product.product_name}</h3>
                                    <div className="text-base font-bold shrink-0">{product.completed_quantity} / {product.total_quantity}</div>
                                </div>

                                <div className="flex justify-between text-xs opacity-90">
                                    <span>REMAINING: {remaining}</span>
                                    <span>TO MAKE: {toMake}</span>
                                </div>

                                <div className="pt-2 border-t border-border/50">
                                    <div className="text-xs font-medium mb-1">Ready Stock</div>
                                    <div className="flex items-center gap-1">
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="outline"
                                            className="h-7 w-7 shrink-0"
                                            onClick={() => saveReadyStock(product.product_id, readyQty - 1)}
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
                                                    [product.product_id]: Math.max(0, Number(e.target.value)),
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
                                            className="h-7 text-center text-sm px-1"
                                        />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="outline"
                                            className="h-7 w-7 shrink-0"
                                            onClick={() => saveReadyStock(product.product_id, readyQty + 1)}
                                        >
                                            <Plus className="h-3 w-3" />
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        );
                    })}
                </div>

                <Card className="dark:bg-[#222124]">
                    <div className="flex sm:flex-row flex-col sm:justify-between  items-center sm:items-start pb-4 gap-4 sm:gap-0">
                        <CardTitle className="px-6 ">
                            <div className="inline-flex gap-2 text-lg font-bold">
                                Orders for <p className="underline">{new Date(selectedDate).toLocaleDateString('en-US', {
                                    weekday: 'long',
                                    month: 'long',
                                    day: 'numeric',
                                    year: 'numeric',
                                })}</p>
                            </div>
                        </CardTitle>
                        <div className="flex gap-2 items-center mr-4">
                            <Input
                                placeholder="Search Customer..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full"
                            />
                            <Button onClick={() => handleSearch()} type="button">Search</Button>
                            <Button onClick={handleReset} variant="secondary" type="button">Reset</Button>
                        </div>
                    </div>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>#</TableHead>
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
                                {orders.data.map((item, index) => (
                                    <TableRow key={index}>
                                        <TableCell>
                                            <div className="flex flex-col gap-1">
                                            <BookingTypeBadge type={item.booking_type} />
                                            <Link href={transactions.show(item.transaction_id).url}>
                                            <div className="text-blue-500">{item.transaction.order_number}</div>
                                            </Link>
                                            </div>
                                            </TableCell>
                                        <TableCell><CustomerDetail customer={item.transaction.customer}/></TableCell>
                                        <TableCell>{item.quantity} - {item.product_name}</TableCell>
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
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
};

export default LalamovePage;
