import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AppLayout from "@/layouts/app-layout";
import { dashboard } from "@/routes";
import { BreadcrumbItem } from "@/types";
import { Head, router } from "@inertiajs/react";
import React from "react";
import { OrderItemTypes } from "@/types/order_items";
import { TransactionTypes } from "@/types/transactions";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Trash2Icon } from "lucide-react";
import EditOrderItem from "./components/edit-order-item";

type Props = {
    transaction: {
        data: TransactionTypes;
    };
};

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: "Dashboard",
        href: dashboard().url,
    },
];

const Show: React.FC<Props> = ({ transaction }) => {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Transaction #${transaction.data.order_number}`} />

            {/* Transaction Header */}
            <Card className="mb-6">
                <CardHeader className="flex flex-row items-center justify-between gap-4">
                    <CardTitle>Transaction Details - #{transaction.data.order_number}</CardTitle>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="sm">
                                <Trash2Icon className="mr-2 h-4 w-4" />
                                Delete Transaction
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Delete Transaction #{transaction.data.order_number}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    This will permanently delete this transaction and all of its order items. This action cannot be undone.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={() => router.delete(`/transactions/${transaction.data.id}`)}
                                >
                                    Delete
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <Label>Name</Label>
                            <div className="font-medium">{transaction.data.customer.name}</div>
                        </div>
                        <div>
                            <Label>Username</Label>
                            <div className="font-medium">{transaction.data.customer.username}</div>
                        </div>
                        <div>
                            <Label>Address</Label>
                            <div className="font-medium">{transaction.data.customer.address}</div>
                        </div>
                        <div>
                            <Label>Phone</Label>
                            <div className="font-medium">{transaction.data.customer.phone}</div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Order Items */}
            <h2 className="text-xl font-semibold mb-4">Order Items</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {transaction.data.order_items &&
                    transaction.data.order_items.map((item: OrderItemTypes, index: number) => (
                        <Card key={index} className="border shadow-sm hover:shadow-md transition p-4">
                            <CardContent className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <h3 className="font-semibold text-lg">{item.product_name}</h3>
                                    <div className="inline-flex gap-2">
                                    <Badge
                                        className={`${
                                            item.status === "completed"
                                                ? "border-[#b89c8a] bg-[#e6d8cc] text-espresso"
                                                : item.status === "pending"
                                                ? "border-[#d6c3a8] bg-oat text-[#5c4335]"
                                                : item.status === "ready"
                                                ? "border-[#c99d80] bg-[#efe0d3] text-[#5a2f1a]"
                                                : "border-[#d9aa79] bg-[#f5e4cd] text-[#6e3e14]"
                                        }`}
                                    >
                                        {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                                    </Badge>
                                    <EditOrderItem orderItem={item} />
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button size="icon" variant="destructive">
                                                <Trash2Icon className="h-4 w-4" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Delete Order Item?</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    Are you sure you want to remove {item.quantity}x {item.product_name} from this transaction?
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                <AlertDialogAction
                                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                                    onClick={() =>
                                                        router.delete(`/transactions/orders/${item.id}`, {
                                                            preserveScroll: true,
                                                        })
                                                    }
                                                >
                                                    Delete
                                                </AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                    </div>
                                </div>
                                <div className="text-sm text-muted-foreground">
                                    <p>
                                        <span className="font-medium">Quantity:</span> {item.quantity}
                                    </p>
                                    <p>
                                        <span className="font-medium">Delivery Date:</span>{" "}
                                        {new Date(item.delivery_date).toLocaleString("en-US", {
                                            weekday: "short",
                                            month: "short",
                                            day: "numeric",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                        })}
                                    </p>
                                    <p>
                                        <span className="font-medium">Delivery Address:</span>{" "}
                                        {item.delivery_address}
                                    </p>
                                    <p> <span className="font-medium">Booking Type:</span>{" "}{item.booking_type}</p>
                                    {item.memo && (
                                        <p>
                                            <span className="font-medium">Memo:</span> <blockquote className="mt-6 border-l-2 pl-6 italic">{item.memo}</blockquote>
                                        </p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
            </div>
        </AppLayout>
    );
};

export default Show;
