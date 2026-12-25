import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { OrderItemTypes } from "@/types/order_items";
import { useForm } from "@inertiajs/react";
import { Pencil, StickyNote } from "lucide-react";
import { useEffect, useState } from "react";
import { route } from "ziggy-js";

type Props = {
    order: OrderItemTypes;
    trigger?: React.ReactNode;
};

export default function EditOrderItem({ order, trigger }: Props) {
    const [isOpen, setIsOpen] = useState(false);

    const { data, setData, put, processing, errors } = useForm({
        product_id: order.product_id,
        quantity: order.quantity,
        delivery_date: order.delivery_date,
        booking_type: order.booking_type,
        memo: order.memo ?? "",
    });

    useEffect(() => {
        if (isOpen) {
            setData({
                product_id: order.product_id,
                quantity: order.quantity,
                delivery_date: order.delivery_date,
                booking_type: order.booking_type,
                memo: order.memo ?? "",
            });
        }
    }, [isOpen, order]);

    const submitForm = () => {
        put(route("orders.update", order.id), {
            preserveScroll: true,
            onSuccess: () => setIsOpen(false),
        });
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        submitForm();
    };

    return (
        <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
            <AlertDialogTrigger asChild>
                {trigger ?? (
                    <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="h-8 w-8"
                        title="Edit order memo"
                    >
                        <Pencil className="h-3.5 w-3.5" />
                    </Button>
                )}
            </AlertDialogTrigger>

            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2">
                        <StickyNote className="h-4 w-4 text-caramel" />
                        Edit Order Memo
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {order.transaction?.order_number} &middot;{" "}
                        {order.quantity} &times; {order.product_name}
                        {order.transaction?.customer?.name
                            ? ` — ${order.transaction.customer.name}`
                            : ""}
                    </AlertDialogDescription>
                </AlertDialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label htmlFor={`memo-${order.id}`}>
                                Memo / Special Instructions
                            </Label>
                            {data.memo && (
                                <button
                                    type="button"
                                    onClick={() => setData("memo", "")}
                                    className="text-xs text-muted-foreground hover:text-foreground"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                        <Textarea
                            id={`memo-${order.id}`}
                            rows={4}
                            autoFocus
                            placeholder="Add note, dedication, allergy, or delivery instruction..."
                            value={data.memo}
                            onChange={(e) => setData("memo", e.target.value)}
                            onKeyDown={(e) => {
                                if (
                                    (e.ctrlKey || e.metaKey) &&
                                    e.key === "Enter"
                                ) {
                                    e.preventDefault();
                                    submitForm();
                                }
                            }}
                        />
                        <p className="text-[11px] text-muted-foreground">
                            Tip: Press Ctrl + Enter to save quickly.
                        </p>
                        {errors.memo && (
                            <p className="text-xs text-destructive">
                                {errors.memo}
                            </p>
                        )}
                    </div>

                    <AlertDialogFooter>
                        <AlertDialogCancel type="button" disabled={processing}>
                            Cancel
                        </AlertDialogCancel>
                        <Button type="submit" disabled={processing}>
                            {processing ? "Saving..." : "Save Memo"}
                        </Button>
                    </AlertDialogFooter>
                </form>
            </AlertDialogContent>
        </AlertDialog>
    );
}
