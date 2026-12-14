import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import axios from 'axios';
import { Link } from '@inertiajs/react';
import { ArrowLeft, Calendar, MapPin, MessageSquareHeart, Package, Phone, PlusCircle, Send, User } from 'lucide-react';
import { toast, Toaster } from 'sonner';
import AddOrder, { ParsedOrderJson } from '@/components/dashboard/add-order';
import { dashboard } from '@/routes';
import conversations from '@/routes/api/conversations';

type Message = {
    id: number;
    role: 'user' | 'assistant';
    message: string;
};

type Conversation = {
    id: number;
    title: string;
    messages: Message[];
};

type Props = {
    conversation: Conversation;
};

function parseOrderJson(text: string): ParsedOrderJson | null {
    const trimmed = text.trim();
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

    if (!candidate.startsWith('{')) {
        return null;
    }

    try {
        const parsed = JSON.parse(candidate);
        if (
            parsed &&
            typeof parsed === 'object' &&
            Array.isArray(parsed.orders) &&
            ('customer' in parsed || parsed.orders.length > 0)
        ) {
            return parsed as ParsedOrderJson;
        }
    } catch {
        return null;
    }

    return null;
}

export default function Show({ conversation }: Props) {
    const [messages, setMessages] = useState<Message[]>(
        conversation.messages,
    );

    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [orderModalOpen, setOrderModalOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<ParsedOrderJson | null>(
        null,
    );

    const openOrderModal = (orderData: ParsedOrderJson) => {
        setSelectedOrder(orderData);
        setOrderModalOpen(true);
    };

    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: 'smooth',
        });
    }, [messages]);

    const send = async () => {
        if (!message.trim() || loading) {
            return;
        }

        const text = message.trim();

        // Immediately display user's message
        setMessages((previous) => [
            ...previous,
            {
                id: Date.now(),
                role: 'user',
                message: text,
            },
        ]);

        setMessage('');
        setLoading(true);

        try {
            const { data } = await axios.post(
                `/api/conversations/${conversation.id}/messages`,
                {
                    message: text,
                },
            );

            // Display Gemini response
            setMessages((previous) => [
                ...previous,
                {
                    id: data.message.id,
                    role: 'assistant',
                    message: data.message.message,
                },
            ]);
        } catch (error) {
            console.error(
                'Failed to send message:',
                error,
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex h-screen flex-col bg-zinc-950">
            {/* Header */}

            <header className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
                <div className="flex items-center gap-4">
                    <Link
                        href={dashboard()}
                        title="Back to Dashboard"
                        className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Link>

                    <div>
                        <h1 className="text-xl font-semibold text-white">
                            {conversation.title}
                        </h1>

                        <p className="text-sm text-zinc-400">
                            GrazingBox AI
                        </p>
                    </div>
                </div>

                <Link
                    href={conversations.index()}
                    className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
                >
                    All Conversations
                </Link>
            </header>

            {/* Messages */}

            <main className="flex-1 overflow-y-auto p-6">
                <div className="mx-auto max-w-4xl space-y-6">
                    {messages.length === 0 && (
                        <div className="mt-20 text-center">
                            <h2 className="text-3xl font-bold text-white">
                                Welcome 👋
                            </h2>

                            <p className="mt-2 text-zinc-400">
                                How can I help with
                                GrazingBoxPH?
                            </p>

                            <div className="mt-6 flex flex-wrap justify-center gap-3">
                                <button
                                    onClick={() =>
                                        setMessage(
                                            'How much were our sales today?',
                                        )
                                    }
                                    className="rounded-full border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                                >
                                    Today's sales
                                </button>

                                <button
                                    onClick={() =>
                                        setMessage(
                                            "Show me today's orders",
                                        )
                                    }
                                    className="rounded-full border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                                >
                                    Today's orders
                                </button>

                                <button
                                    onClick={() =>
                                        setMessage(
                                            "Show me tomorrow's deliveries",
                                        )
                                    }
                                    className="rounded-full border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                                >
                                    Tomorrow's deliveries
                                </button>
                            </div>
                        </div>
                    )}

                    {messages.map((item) => {
                        const parsedOrder =
                            item.role === 'assistant'
                                ? parseOrderJson(item.message)
                                : null;

                        return (
                            <div
                                key={item.id}
                                className={`flex ${
                                    item.role === 'user'
                                        ? 'justify-end'
                                        : 'justify-start'
                                }`}
                            >
                                <div
                                    className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm shadow ${
                                        item.role === 'user'
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-zinc-800 text-zinc-100'
                                    }`}
                                >
                                    {item.role === 'assistant' ? (
                                        parsedOrder ? (
                                            <div className="space-y-3">
                                                <div className="flex items-center justify-between border-b border-zinc-700 pb-2">
                                                    <span className="font-semibold text-white">
                                                        Extracted Order Details
                                                    </span>
                                                    {parsedOrder.delivery_method && (
                                                        <span className="rounded-full bg-zinc-700 px-2.5 py-0.5 text-xs text-zinc-200 capitalize">
                                                            {parsedOrder.delivery_method}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="grid gap-1.5 text-zinc-200">
                                                    <div className="flex items-center gap-2">
                                                        <User className="h-4 w-4 shrink-0 text-zinc-400" />
                                                        <span className="font-medium">
                                                            {parsedOrder.customer?.name || 'No customer name'}
                                                        </span>
                                                    </div>
                                                    {parsedOrder.customer?.contact_number && (
                                                        <div className="flex items-center gap-2">
                                                            <Phone className="h-4 w-4 shrink-0 text-zinc-400" />
                                                            <span>
                                                                {parsedOrder.customer.contact_number}
                                                            </span>
                                                        </div>
                                                    )}
                                                    {parsedOrder.pickup_location && (
                                                        <div className="flex items-center gap-2">
                                                            <MapPin className="h-4 w-4 shrink-0 text-zinc-400" />
                                                            <span>
                                                                Pickup: {parsedOrder.pickup_location}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>

                                                {parsedOrder.orders && parsedOrder.orders.length > 0 && (
                                                    <div className="space-y-2">
                                                        {parsedOrder.orders.map((order, idx) => (
                                                            <div
                                                                key={idx}
                                                                className="rounded-xl border border-zinc-700 bg-zinc-900/60 p-3 space-y-1.5"
                                                            >
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <div className="flex items-center gap-2 font-medium text-white">
                                                                        <Package className="h-4 w-4 shrink-0 text-emerald-400" />
                                                                        <span>
                                                                            {order.product_name || 'Unspecified product'}
                                                                        </span>
                                                                    </div>
                                                                    <span className="rounded bg-zinc-700 px-2 py-0.5 text-xs font-medium text-zinc-200">
                                                                        Qty: {order.quantity ?? 1}
                                                                    </span>
                                                                </div>

                                                                {order.delivery_date && (
                                                                    <div className="flex items-center gap-2 text-xs text-zinc-300">
                                                                        <Calendar className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                                                                        <span>{order.delivery_date}</span>
                                                                    </div>
                                                                )}

                                                                {order.delivery_address && (
                                                                    <div className="flex items-center gap-2 text-xs text-zinc-300">
                                                                        <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                                                                        <span>{order.delivery_address}</span>
                                                                    </div>
                                                                )}

                                                                {order.dedication && (
                                                                    <div className="flex items-start gap-2 text-xs text-zinc-300">
                                                                        <MessageSquareHeart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-400" />
                                                                        <span className="italic">
                                                                            "{order.dedication}"
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                <div className="pt-1">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openOrderModal(
                                                                parsedOrder,
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-500"
                                                    >
                                                        <PlusCircle className="h-4 w-4" />
                                                        Create Order
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="prose prose-invert max-w-none">
                                                <ReactMarkdown>
                                                    {item.message}
                                                </ReactMarkdown>
                                            </div>
                                        )
                                    ) : (
                                        item.message
                                    )}
                                </div>
                            </div>
                        );
                    })}

                    {loading && (
                        <div className="flex justify-start">
                            <div className="rounded-2xl bg-zinc-800 px-4 py-3 text-sm text-zinc-300">
                                GrazingBox AI is thinking...
                            </div>
                        </div>
                    )}

                    <div ref={bottomRef} />
                </div>
            </main>

            {/* Input */}

            <footer className="border-t border-zinc-800 p-4">
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        send();
                    }}
                    className="mx-auto flex max-w-4xl gap-3"
                >
                    <input
                        value={message}
                        onChange={(event) =>
                            setMessage(event.target.value)
                        }
                        placeholder="Ask GrazingBox AI..."
                        disabled={loading}
                        className="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-blue-500"
                    />

                    <button
                        type="submit"
                        disabled={
                            loading || !message.trim()
                        }
                        className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <Send className="h-4 w-4" />

                        {loading
                            ? 'Thinking...'
                            : 'Send'}
                    </button>
                </form>
            </footer>

            <AddOrder
                open={orderModalOpen}
                onOpenChange={setOrderModalOpen}
                initialData={selectedOrder}
                hideTrigger
                onSuccess={() => toast.success('Order has been added!')}
            />
            <Toaster position="bottom-right" richColors />
        </div>
    );
}