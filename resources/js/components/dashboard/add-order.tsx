import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClipboardPasteIcon, Loader2Icon, MinusIcon, PackageIcon, PlusIcon, Trash2Icon, UserIcon } from "lucide-react";
import { useForm } from "@inertiajs/react";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { route } from "ziggy-js";
import { toast } from "sonner";
import { ProductProps } from "@/types/product";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxGroup, ComboboxInput, ComboboxItem } from "../ui/combobox";
import { Checkbox } from "../ui/checkbox";
import { Textarea } from "../ui/textarea";

interface OrderItem {
    product_id: number | null;
    quantity: number;
    delivery_date: string;
    booking_type: "pickup" | "customer_booked" | "staff_booked" | "";
    delivery_address: string;
    memo?: string;
}

interface OrderFormData {
    name: string;
    username: string;
    address: string;
    phone: string;
    source?: string;
    items: OrderItem[];
}


export interface ParsedOrderJson {
    customer?: {
        name?: string | null;
        contact_number?: string | null;
    };
    orders?: Array<{
        product_name?: string | null;
        quantity?: number | null;
        delivery_date?: string | null;
        delivery_address?: string | null;
        dedication?: string | null;
    }>;
    delivery_method?: string | null;
    pickup_location?: string | null;
}

interface AddOrderProps {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    initialData?: ParsedOrderJson | null;
    hideTrigger?: boolean;
    onSuccess?: () => void;
}

function findProductId(
    productName: string | null | undefined,
    products: ProductProps[],
): number | null {
    if (!productName) return null;
    const target = String(productName).trim().toLowerCase();
    if (!target) return null;

    const exact = products.find(
        (p) => String(p.name ?? "").trim().toLowerCase() === target,
    );
    if (exact) return exact.id;

    const partial = products.find((p) => {
        const name = String(p.name ?? "").trim().toLowerCase();
        return name.includes(target) || target.includes(name);
    });
    return partial ? partial.id : null;
}

function formatDeliveryDate(dateStr: string | null | undefined): string {
    if (!dateStr) return "";
    const trimmed = dateStr.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return `${trimmed}T09:00`;
    }
    if (trimmed.includes("T")) {
        const [date, time] = trimmed.split("T");
        const hour = time?.split(":")[0] ?? "09";
        return `${date}T${hour.padStart(2, "0")}:00`;
    }
    return "";
}

function mapBookingType(
    deliveryMethod: string | null | undefined,
): OrderItem["booking_type"] {
    if (!deliveryMethod) return "staff_booked";
    const normalized = String(deliveryMethod).trim().toLowerCase();
    if (normalized === "pickup" || normalized === "pick up" || normalized === "pick-up") {
        return "pickup";
    }
    if (normalized === "customer_booked" || normalized === "customer") {
        return "customer_booked";
    }
    return "staff_booked";
}

export default function AddOrder({
    open,
    onOpenChange,
    initialData,
    hideTrigger = false,
    onSuccess,
}: AddOrderProps = {}) {
    const { data, setData, post, processing, errors, reset } = useForm<OrderFormData>({
        name: "",
        username: "",
        address: "",
        phone: "",
        source: "Facebook",
        items: [
            {
                product_id: null,
                quantity: 1,
                delivery_date: "",
                booking_type: "customer_booked",
                delivery_address: "",
                memo: "",
            },
        ],
    });

    const [products, setProducts] = useState<ProductProps[]>([]);
    const [customers, setCustomers] = useState<any[]>([]);
    const [filtered, setFiltered] = useState<any[]>([]);
    const [internalOpen, setInternalOpen] = useState(false);
    const [copyAddress, setCopyAddress] = useState<boolean[]>([]);
    const prefilledRef = useRef<ParsedOrderJson | null>(null);
    const productsMatchedRef = useRef(false);

    const isOpen = open !== undefined ? open : internalOpen;
    const setIsOpen = onOpenChange ?? setInternalOpen;

    useEffect(() => {
        axios.get("/api/products").then((res) => setProducts(res.data));
        axios.get("/api/customers").then((res) => setCustomers(res.data));
    }, []);

    useEffect(() => {
        if (!isOpen) {
            prefilledRef.current = null;
            productsMatchedRef.current = false;
            return;
        }

        if (!initialData) return;

        if (prefilledRef.current !== initialData) {
            prefilledRef.current = initialData;
            productsMatchedRef.current = products.length > 0;

            const customerName = String(initialData.customer?.name ?? "");
            const contactNumber = String(initialData.customer?.contact_number ?? "");
            const matchedCustomer = customers.find(
                (c) =>
                    (contactNumber && String(c.phone ?? "") === contactNumber) ||
                    (customerName &&
                        String(c.name ?? "").toLowerCase() ===
                        customerName.toLowerCase()),
            );

            const defaultBookingType = mapBookingType(initialData.delivery_method);
            const parsedItems: OrderItem[] =
                initialData.orders && initialData.orders.length > 0
                    ? initialData.orders.map((order) => ({
                        product_id: findProductId(order.product_name, products),
                        quantity: order.quantity && order.quantity > 0 ? order.quantity : 1,
                        delivery_date: formatDeliveryDate(order.delivery_date),
                        booking_type: defaultBookingType,
                        delivery_address:
                            order.delivery_address ??
                            initialData.pickup_location ??
                            "",
                        memo: order.dedication ?? "",
                    }))
                    : [
                        {
                            product_id: null,
                            quantity: 1,
                            delivery_date: "",
                            booking_type: defaultBookingType,
                            delivery_address: initialData.pickup_location ?? "",
                            memo: "",
                        },
                    ];

            setCopyAddress(parsedItems.map(() => false));
            setData({
                name: matchedCustomer?.name ?? customerName,
                username: matchedCustomer?.username ?? customerName,
                address:
                    matchedCustomer?.address ??
                    initialData.orders?.[0]?.delivery_address ??
                    initialData.pickup_location ??
                    "",
                phone: matchedCustomer?.phone ?? contactNumber,
                source: matchedCustomer?.source ?? "Facebook",
                items: parsedItems,
            });
            return;
        }

        if (!productsMatchedRef.current && products.length > 0 && initialData.orders?.length) {
            productsMatchedRef.current = true;
            setData((prev) => ({
                ...prev,
                items: prev.items.map((item, idx) => {
                    if (item.product_id !== null) return item;
                    const sourceOrder = initialData.orders?.[idx];
                    return {
                        ...item,
                        product_id: findProductId(sourceOrder?.product_name, products),
                    };
                }),
            }));
        }
    }, [isOpen, initialData, products, customers]);

    const handleSearch = (value: string) => {
        setData("username", value);
        if (value.trim() === "") {
            setFiltered([]);
            return;
        }
        const query = String(value).toLowerCase();
        const results = customers.filter(
            (c) =>
                String(c.username ?? "").toLowerCase().includes(query) ||
                String(c.name ?? "").toLowerCase().includes(query) ||
                String(c.phone ?? "").toLowerCase().includes(query),
        );
        setFiltered(results);
    };

    const handleSelect = (username: string) => {
        const customer = customers.find((c) => c.username === username);
        if (customer) {
            setData({
                ...data,
                username: customer.username ?? "",
                name: customer.name ?? "",
                address: customer.address ?? "",
                phone: customer.phone ?? "",
                source: customer.source ?? "Facebook",
            });
        }
    };

    const addItem = () => {
        const lastItem = data.items[data.items.length - 1];
        setData("items", [
            ...data.items,
            {
                product_id: null,
                quantity: 1,
                delivery_date: lastItem?.delivery_date ?? "",
                booking_type: lastItem?.booking_type ?? "staff_booked",
                delivery_address: lastItem?.delivery_address ?? "",
                memo: "",
            },
        ]);
        setCopyAddress((prev) => [...prev, false]);
    };

    const updateItem = (index: number, key: keyof OrderItem, value: any) => {
        const newItems = [...data.items];
        newItems[index][key] = value;
        setData("items", newItems);
    };

    const removeItem = (index: number) => {
        if (data.items.length <= 1) return;
        setData(
            "items",
            data.items.filter((_, i) => i !== index),
        );
        setCopyAddress((prev) => prev.filter((_, i) => i !== index));
    };

    const estimatedTotal = data.items.reduce((sum, item) => {
        const product = products.find((p) => p.id === item.product_id);
        return sum + (product ? Number(product.price) * (item.quantity || 0) : 0);
    }, 0);

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        post(route("transaction.orders.store"), {
            onSuccess: (page) => {
                const flash = (page.props as { flash?: { error?: string } })?.flash;
                if (flash?.error) {
                    toast.error(flash.error);
                    return;
                }
                setIsOpen(false);
                reset();
                onSuccess?.();
            },
            onError: () => {
                toast.error("Please check the highlighted fields and try again.");
            },
        });
    };

    const [orderMessage, setOrderMessage] = useState("");
    const [parsing, setParsing] = useState(false);

    const handleParseMessage = async () => {
        if (!orderMessage.trim()) {
            toast.error("Please paste the customer's order message.");
            return;
        }

        setParsing(true);

        try {
            const { data: parsed } = await axios.post<ParsedOrderJson>(
                "/api/orders/parse",
                { text: orderMessage },
            );

            const customerName = parsed.customer?.name ?? "";
            const contactNumber = parsed.customer?.contact_number ?? "";

            const matchedCustomer = customers.find(
                (customer) =>
                    (contactNumber &&
                        String(customer.phone ?? "") === contactNumber) ||
                    (customerName &&
                        String(customer.name ?? "").toLowerCase() ===
                        customerName.toLowerCase()),
            );

            const bookingType = mapBookingType(parsed.delivery_method);

            const parsedItems: OrderItem[] = parsed.orders?.length
                ? parsed.orders.map((order) => ({
                    product_id: findProductId(order.product_name, products),
                    quantity:
                        order.quantity && order.quantity > 0
                            ? order.quantity
                            : 1,
                    delivery_date: formatDeliveryDate(order.delivery_date),
                    booking_type: bookingType,
                    delivery_address: order.delivery_address ?? "",
                    memo: order.dedication ?? "",
                }))
                : [
                    {
                        product_id: null,
                        quantity: 1,
                        delivery_date: "",
                        booking_type: bookingType,
                        delivery_address: "",
                        memo: "",
                    },
                ];

            setData({
                ...data,
                name: matchedCustomer?.name ?? customerName,
                username: matchedCustomer?.username ?? "",
                phone: matchedCustomer?.phone ?? contactNumber,
                address: matchedCustomer?.address ?? "",
                source: matchedCustomer?.source ?? "Facebook",
                items: parsedItems,
            });

            setFiltered([]);
            setCopyAddress(parsedItems.map(() => false));

            toast.success("Order details populated successfully!");
        } catch (error) {
            toast.error(
                "Unable to parse order message. Please check the message and try again.",
            );
        } finally {
            setParsing(false);
        }
    };

    return (
        <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
            {!hideTrigger && (
                <AlertDialogTrigger asChild>
                    <Button>
                        <PlusIcon className="mr-2" /> Add Order
                    </Button>
                </AlertDialogTrigger>
            )}

            <AlertDialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
                <AlertDialogHeader>
                    <AlertDialogTitle className="text-xl font-bold">
                        Add New Order
                    </AlertDialogTitle>
                </AlertDialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* ORDER MESSAGE PARSER */}
                    <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                            <ClipboardPasteIcon className="h-4 w-4" />
                            <span>Paste Order Message</span>
                        </div>

                        <Textarea
                            value={orderMessage}
                            onChange={(e) => setOrderMessage(e.target.value)}
                            placeholder="Paste the customer's order message here..."
                            rows={5}
                            className="resize-y"
                        />

                        <div className="flex justify-end">
                            <Button
                                type="button"
                                onClick={handleParseMessage}
                                disabled={parsing || !orderMessage.trim()}
                            >
                                {parsing ? (
                                    <>
                                        <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                                        Parsing...
                                    </>
                                ) : (
                                    <>
                                        <ClipboardPasteIcon className="mr-2 h-4 w-4" />
                                        Parse Message
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                    {/* CUSTOMER DETAILS */}
                    <div className="rounded-xl border bg-muted/20 p-4 space-y-4">

                        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                            <UserIcon className="h-4 w-4" />
                            <span>Customer Details</span>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label required>Customer Username</Label>
                                <Combobox
                                    type="single"
                                    inputValue={data.username ?? ""}
                                    onInputValueChange={handleSearch}
                                    onValueChange={handleSelect}
                                    shouldFilter={false}
                                >
                                    <ComboboxInput placeholder="Search username, name, or phone..." />
                                    <ComboboxContent>
                                        {filtered.length === 0 ? (
                                            <ComboboxEmpty>No customers found.</ComboboxEmpty>
                                        ) : (
                                            <ComboboxGroup heading="Customers">
                                                {filtered
                                                    .filter((c) => Boolean(c.username))
                                                    .map((c) => (
                                                        <ComboboxItem
                                                            key={c.id}
                                                            value={String(c.username)}
                                                        >
                                                            {`${c.username}${c.name ? ` (${c.name})` : ""}`}
                                                        </ComboboxItem>
                                                    ))}
                                            </ComboboxGroup>
                                        )}
                                    </ComboboxContent>
                                </Combobox>
                                {errors.username && (
                                    <p className="text-mahogany text-xs">{errors.username}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label>Full Name</Label>
                                <Input
                                    value={data.name}
                                    onChange={(e) => setData("name", e.target.value)}
                                    placeholder="Enter customer name"
                                />
                                {errors.name && (
                                    <p className="text-mahogany text-xs">{errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label>Phone</Label>
                                <Input
                                    value={data.phone}
                                    onChange={(e) => setData("phone", e.target.value)}
                                    placeholder="e.g. 09171234567"
                                />
                                {errors.phone && (
                                    <p className="text-mahogany text-xs">{errors.phone}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label required>Source</Label>
                                <Select
                                    value={data.source}
                                    onValueChange={(value) => setData("source", value)}
                                >
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder="Select Source" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Facebook">Facebook</SelectItem>
                                        <SelectItem value="Instagram">Instagram</SelectItem>
                                        <SelectItem value="Tiktok">Tiktok</SelectItem>
                                        <SelectItem value="Walk-in">Walk-in</SelectItem>
                                        <SelectItem value="Other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                                {errors.source && (
                                    <p className="text-mahogany text-xs">{errors.source}</p>
                                )}
                            </div>

                            {/* <div className="sm:col-span-2 space-y-1.5">
                                <Label>Customer Address</Label>
                                <Input
                                    value={data.address}
                                    onChange={(e) => setData("address", e.target.value)}
                                    placeholder="Enter customer address"
                                />
                                {errors.address && (
                                    <p className="text-mahogany text-xs">{errors.address}</p>
                                )}
                            </div> */}
                        </div>
                    </div>

                    {/* ORDER ITEMS */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                                <PackageIcon className="h-4 w-4" />
                                <span>Order Items ({data.items.length})</span>
                            </div>
                            <Button type="button" variant="secondary" size="sm" onClick={addItem}>
                                <PlusIcon className="mr-1.5 h-4 w-4" />
                                Add Item
                            </Button>
                        </div>

                        <div className="space-y-4">
                            {data.items.map((item, index) => {
                                const selectedProduct = products.find(
                                    (p) => p.id === item.product_id,
                                );
                                const lineSubtotal = selectedProduct
                                    ? Number(selectedProduct.price) * (item.quantity || 0)
                                    : 0;

                                return (
                                    <div
                                        key={index}
                                        className="rounded-xl border bg-card p-4 space-y-4 shadow-sm"
                                    >
                                        <div className="flex items-center justify-between border-b pb-2.5">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-semibold">
                                                    Item #{index + 1}
                                                </span>
                                                {lineSubtotal > 0 && (
                                                    <span className="rounded-full bg-roast/15 px-2.5 py-0.5 text-xs font-medium text-roast">
                                                        ₱{lineSubtotal.toLocaleString()}
                                                    </span>
                                                )}
                                            </div>
                                            {data.items.length > 1 && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                    onClick={() => removeItem(index)}
                                                >
                                                    <Trash2Icon className="mr-1 h-3.5 w-3.5" />
                                                    Remove
                                                </Button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            {/* Product */}
                                            <div className="space-y-1.5">
                                                <Label required>Product</Label>
                                                <Select
                                                    value={item.product_id?.toString() ?? ""}
                                                    onValueChange={(val) =>
                                                        updateItem(index, "product_id", Number(val))
                                                    }
                                                >
                                                    <SelectTrigger className="w-full">
                                                        <SelectValue placeholder="Select a product" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {products.map((product) => (
                                                            <SelectItem
                                                                key={product.id}
                                                                value={product.id.toString()}
                                                            >
                                                                {product.name} — ₱{product.price}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                {errors[`items.${index}.product_id`] && (
                                                    <p className="text-mahogany text-xs">
                                                        {errors[`items.${index}.product_id`]}
                                                    </p>
                                                )}
                                            </div>

                                            {/* Quantity */}
                                            <div className="space-y-1.5">
                                                <Label required>Quantity</Label>
                                                <div className="flex items-center gap-1.5">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        className="h-9 w-9 shrink-0"
                                                        onClick={() =>
                                                            updateItem(
                                                                index,
                                                                "quantity",
                                                                Math.max(1, (item.quantity || 1) - 1),
                                                            )
                                                        }
                                                        disabled={item.quantity <= 1}
                                                    >
                                                        <MinusIcon className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Input
                                                        type="number"
                                                        min={1}
                                                        value={item.quantity}
                                                        onChange={(e) =>
                                                            updateItem(
                                                                index,
                                                                "quantity",
                                                                Math.max(1, Number(e.target.value)),
                                                            )
                                                        }
                                                        className="text-center"
                                                    />
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        className="h-9 w-9 shrink-0"
                                                        onClick={() =>
                                                            updateItem(
                                                                index,
                                                                "quantity",
                                                                (item.quantity || 1) + 1,
                                                            )
                                                        }
                                                    >
                                                        <PlusIcon className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                                {errors[`items.${index}.quantity`] && (
                                                    <p className="text-mahogany text-xs">
                                                        {errors[`items.${index}.quantity`]}
                                                    </p>
                                                )}
                                            </div>

                                            {/* Delivery Date */}
                                            <div className="space-y-1.5">
                                                <Label required>Delivery Date &amp; Time</Label>
                                                <Input
                                                    type="datetime-local"
                                                    step={3600}
                                                    value={item.delivery_date}
                                                    onChange={(e) => {
                                                        const value = e.target.value;
                                                        if (!value) {
                                                            updateItem(index, "delivery_date", "");
                                                            return;
                                                        }
                                                        const [date, time] = value.split("T");
                                                        const hour = time?.split(":")[0] ?? "09";
                                                        updateItem(
                                                            index,
                                                            "delivery_date",
                                                            `${date}T${hour}:00`,
                                                        );
                                                    }}
                                                />
                                                {errors[`items.${index}.delivery_date`] && (
                                                    <p className="text-mahogany text-xs">
                                                        {errors[`items.${index}.delivery_date`]}
                                                    </p>
                                                )}
                                            </div>

                                            {/* Booking Type */}
                                            <div className="space-y-1.5">
                                                <Label required>Booking Type</Label>
                                                <Select
                                                    value={item.booking_type ?? ""}
                                                    onValueChange={(value) =>
                                                        updateItem(index, "booking_type", value)
                                                    }
                                                >
                                                    <SelectTrigger className="w-full">
                                                        <SelectValue placeholder="Select booking type" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="pickup">Pick Up</SelectItem>
                                                        <SelectItem value="customer_booked">
                                                            Customer Will Book
                                                        </SelectItem>
                                                        <SelectItem value="staff_booked">
                                                            We Will Book
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                {errors[`items.${index}.booking_type`] && (
                                                    <p className="text-mahogany text-xs">
                                                        {errors[`items.${index}.booking_type`]}
                                                    </p>
                                                )}
                                            </div>

                                            {/* Delivery Address */}
                                            <div className="sm:col-span-2 space-y-1.5">
                                                <Label>Delivery Address</Label>
                                                <Input
                                                    value={item.delivery_address}
                                                    onChange={(e) =>
                                                        updateItem(
                                                            index,
                                                            "delivery_address",
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Enter delivery address"
                                                    disabled={copyAddress[index] === true}
                                                />
                                                {errors[`items.${index}.delivery_address`] && (
                                                    <p className="text-mahogany text-xs">
                                                        {errors[`items.${index}.delivery_address`]}
                                                    </p>
                                                )}
                                                <div className="flex items-center gap-2 pt-1">
                                                    <Checkbox
                                                        checked={copyAddress[index] === true}
                                                        onCheckedChange={(checked) => {
                                                            const temp = [...copyAddress];
                                                            temp[index] = checked === true;
                                                            setCopyAddress(temp);

                                                            if (checked) {
                                                                updateItem(
                                                                    index,
                                                                    "delivery_address",
                                                                    data.address,
                                                                );
                                                            } else {
                                                                updateItem(index, "delivery_address", "");
                                                            }
                                                        }}
                                                    />
                                                    <Label className="text-xs font-normal text-muted-foreground">
                                                        Same as customer address
                                                    </Label>
                                                </div>
                                            </div>

                                            {/* Memo / Dedication */}
                                            <div className="sm:col-span-2 space-y-1.5">
                                                <Label>Memo / Dedication</Label>
                                                <Input
                                                    value={item.memo || ""}
                                                    onChange={(e) =>
                                                        updateItem(index, "memo", e.target.value)
                                                    }
                                                    placeholder="Optional dedication or delivery notes"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <AlertDialogFooter className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t pt-4">
                        <div className="text-sm text-muted-foreground">
                            Estimated Total:{" "}
                            <span className="font-bold text-foreground">
                                ₱{estimatedTotal.toLocaleString()}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <AlertDialogCancel disabled={processing}>Cancel</AlertDialogCancel>
                            <Button type="submit" disabled={processing}>
                                {processing ? "Saving..." : "Save Order"}
                            </Button>
                        </div>
                    </AlertDialogFooter>
                </form>
            </AlertDialogContent>
        </AlertDialog>
    );
}
