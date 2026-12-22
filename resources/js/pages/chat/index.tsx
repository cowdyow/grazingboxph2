import AddOrder, { ParsedOrderJson } from '@/components/dashboard/add-order';
import { Button } from '@/components/ui/button';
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
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';
import axios from 'axios';
import {
    Bot,
    Calendar,
    MapPin,
    Menu,
    MessageSquare,
    MessageSquareHeart,
    Package,
    Phone,
    Plus,
    PlusCircle,
    Send,
    Trash2,
    User,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard().url,
    },
    {
        title: 'Conversations',
        href: '/api/conversations',
    },
];

type Message = {
    id: number;
    role: 'user' | 'assistant';
    message: string;
};

type Conversation = {
    id: number;
    title: string;
    created_at?: string;
    updated_at?: string;
    messages?: Message[];
};

type Props = {
    conversations?: Conversation[];
    activeConversation?: Conversation | null;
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

export default function Index({
    conversations: initialConversations = [],
    activeConversation: initialActive = null,
}: Props) {
    const [conversations, setConversations] =
        useState<Conversation[]>(initialConversations);
    const [activeConversation, setActiveConversation] =
        useState<Conversation | null>(initialActive);
    const [messages, setMessages] = useState<Message[]>(
        initialActive?.messages ?? [],
    );
    const [loadingChat, setLoadingChat] = useState(false);

    const [title, setTitle] = useState('');
    const [creating, setCreating] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);

    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(true);

    const [orderModalOpen, setOrderModalOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<ParsedOrderJson | null>(
        null,
    );

    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Auto-select the first conversation if none is active
    useEffect(() => {
        if (!activeConversation && conversations.length > 0) {
            selectConversation(conversations[0].id);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const selectConversation = async (conversationId: number) => {
        if (activeConversation?.id === conversationId && messages.length > 0) {
            return;
        }

        setLoadingChat(true);
        try {
            const { data } = await axios.get<Conversation>(
                `/api/conversations/${conversationId}`,
                {
                    headers: { Accept: 'application/json' },
                },
            );
            setActiveConversation(data);
            setMessages(data.messages ?? []);
        } catch (error) {
            console.error('Failed to load conversation:', error);
            toast.error('Failed to load conversation.');
        } finally {
            setLoadingChat(false);
        }
    };

    const createConversation = async () => {
        if (!title.trim() || creating) {
            return;
        }

        setCreating(true);
        try {
            const { data } = await axios.post<Conversation>(
                '/api/conversations',
                { title: title.trim() },
            );

            setConversations((prev) => [data, ...prev]);
            setActiveConversation(data);
            setMessages([]);
            setTitle('');
            setDialogOpen(false);
        } catch (error) {
            console.error('Failed to create conversation:', error);
            toast.error('Failed to create conversation.');
        } finally {
            setCreating(false);
        }
    };

    const deleteConversation = async (
        e: React.MouseEvent,
        conversationId: number,
    ) => {
        e.stopPropagation();
        try {
            await axios.delete(`/api/conversations/${conversationId}`);
            const remaining = conversations.filter(
                (c) => c.id !== conversationId,
            );
            setConversations(remaining);

            if (activeConversation?.id === conversationId) {
                if (remaining.length > 0) {
                    selectConversation(remaining[0].id);
                } else {
                    setActiveConversation(null);
                    setMessages([]);
                }
            }
            toast.success('Conversation deleted.');
        } catch (error) {
            console.error('Failed to delete conversation:', error);
            toast.error('Failed to delete conversation.');
        }
    };

    const send = async () => {
        if (!message.trim() || sending || !activeConversation) {
            return;
        }

        const text = message.trim();
        setMessages((prev) => [
            ...prev,
            { id: Date.now(), role: 'user', message: text },
        ]);
        setMessage('');
        setSending(true);

        try {
            const { data } = await axios.post(
                `/api/conversations/${activeConversation.id}/messages`,
                { message: text },
            );

            setMessages((prev) => [
                ...prev,
                {
                    id: data.message.id,
                    role: 'assistant',
                    message: data.message.message,
                },
            ]);
        } catch (error) {
            console.error('Failed to send message:', error);
            toast.error('Failed to send message.');
        } finally {
            setSending(false);
        }
    };

    const openOrderModal = (orderData: ParsedOrderJson) => {
        setSelectedOrder(orderData);
        setOrderModalOpen(true);
    };

    return (
        <AppLayout /* breadcrumbs={breadcrumbs} */>
            <Head title="GrazingBox AI" />
            <div className="flex h-[calc(100vh-7.5rem)] overflow-hidden rounded-xl border bg-card text-foreground shadow-sm">
                {/* Left Sidebar */}
                <aside
                    className={`${
                        sidebarOpen ? 'w-72' : 'w-0'
                    } flex shrink-0 flex-col border-r bg-muted/30 transition-all duration-200 overflow-hidden`}
                >
                    <div className="flex items-center justify-between border-b p-4">
                        <div className="flex items-center gap-2">
                            <Bot className="h-5 w-5 text-primary" />
                            <span className="font-semibold text-sm">
                                GrazingBox AI
                            </span>
                        </div>
                    </div>

                <div className="p-3">
                    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                        <DialogTrigger asChild>
                            <Button
                                className="w-full justify-start gap-2"
                                variant="secondary"
                            >
                                <Plus className="h-4 w-4" />
                                New Conversation
                            </Button>
                        </DialogTrigger>

                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>New Conversation</DialogTitle>
                                <DialogDescription>
                                    Give your conversation a name so you can
                                    easily find it later.
                                </DialogDescription>
                            </DialogHeader>

                            <div className="py-4">
                                <Input
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            createConversation();
                                        }
                                    }}
                                    placeholder="e.g. August Orders"
                                    autoFocus
                                />
                            </div>

                            <DialogFooter>
                                <Button
                                    variant="outline"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={createConversation}
                                    disabled={creating || !title.trim()}
                                >
                                    {creating ? 'Creating...' : 'Create'}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>

                {/* Conversation List */}
                <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
                    {conversations.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs text-muted-foreground">
                            No conversations yet. Start a new one above.
                        </div>
                    ) : (
                        conversations.map((conv) => {
                            const isActive =
                                activeConversation?.id === conv.id;
                            return (
                                <div
                                    key={conv.id}
                                    onClick={() => selectConversation(conv.id)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            selectConversation(conv.id);
                                        }
                                    }}
                                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition ${
                                        isActive
                                            ? 'bg-accent text-accent-foreground font-medium'
                                            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                                    }`}
                                >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        <MessageSquare className="h-4 w-4 shrink-0" />
                                        <span className="truncate">
                                            {conv.title}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) =>
                                            deleteConversation(e, conv.id)
                                        }
                                        className="opacity-0 group-hover:opacity-100 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive transition"
                                        title="Delete conversation"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            );
                        })
                    )}
                </div>
            </aside>

            {/* Right Chat Panel */}
            <div className="flex flex-1 flex-col min-w-0">
                {/* Top Bar */}
                <header className="flex items-center justify-between border-b px-4 py-3">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen((v) => !v)}
                            className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                            title="Toggle sidebar"
                        >
                            {sidebarOpen ? (
                                <X className="h-4 w-4" />
                            ) : (
                                <Menu className="h-4 w-4" />
                            )}
                        </button>
                        <div>
                            <h1 className="text-base font-semibold">
                                {activeConversation
                                    ? activeConversation.title
                                    : 'GrazingBox AI'}
                            </h1>
                            <p className="text-xs text-muted-foreground">
                                Paste a customer order or ask a question
                            </p>
                        </div>
                    </div>
                </header>

                {/* Messages */}
                <main className="flex-1 overflow-y-auto p-6">
                    {!activeConversation ? (
                        <div className="flex h-full flex-col items-center justify-center text-center">
                            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
                                <Bot className="h-7 w-7 text-primary" />
                            </div>
                            <h2 className="text-xl font-semibold">
                                Welcome to GrazingBox AI
                            </h2>
                            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                Select a conversation from the left or create a
                                new one to get started.
                            </p>
                            <Button
                                className="mt-5"
                                onClick={() => setDialogOpen(true)}
                            >
                                <Plus className="mr-2 h-4 w-4" />
                                New Conversation
                            </Button>
                        </div>
                    ) : loadingChat ? (
                        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                            Loading messages...
                        </div>
                    ) : (
                        <div className="mx-auto max-w-3xl space-y-6">
                            {messages.length === 0 && (
                                <div className="mt-16 text-center">
                                    <h2 className="text-2xl font-bold">
                                        How can I help?
                                    </h2>
                                    <p className="mt-2 text-sm text-muted-foreground">
                                        Paste a customer&apos;s order message to
                                        extract it, or ask about sales &amp;
                                        deliveries.
                                    </p>

                                    <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setMessage(
                                                    'How much were our sales today?',
                                                )
                                            }
                                            className="rounded-full border px-4 py-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                        >
                                            Today&apos;s sales
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setMessage(
                                                    "Show me today's orders",
                                                )
                                            }
                                            className="rounded-full border px-4 py-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                        >
                                            Today&apos;s orders
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setMessage(
                                                    "Show me tomorrow's deliveries",
                                                )
                                            }
                                            className="rounded-full border px-4 py-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                        >
                                            Tomorrow&apos;s deliveries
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
                                            className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                                                item.role === 'user'
                                                    ? 'bg-primary text-primary-foreground whitespace-pre-wrap'
                                                    : 'border bg-card text-card-foreground'
                                            }`}
                                        >
                                            {item.role === 'assistant' ? (
                                                parsedOrder ? (
                                                    <div className="space-y-3">
                                                        <div className="flex items-center justify-between border-b pb-2">
                                                            <span className="font-semibold">
                                                                Extracted Order Details
                                                            </span>
                                                            {parsedOrder.delivery_method && (
                                                                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground capitalize">
                                                                    {
                                                                        parsedOrder.delivery_method
                                                                    }
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div className="grid gap-1.5">
                                                            <div className="flex items-center gap-2">
                                                                <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                                <span className="font-medium">
                                                                    {parsedOrder
                                                                        .customer
                                                                        ?.name ||
                                                                        'No customer name'}
                                                                </span>
                                                            </div>
                                                            {parsedOrder
                                                                .customer
                                                                ?.contact_number && (
                                                                <div className="flex items-center gap-2">
                                                                    <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                                    <span>
                                                                        {
                                                                            parsedOrder
                                                                                .customer
                                                                                .contact_number
                                                                        }
                                                                    </span>
                                                                </div>
                                                            )}
                                                            {parsedOrder.pickup_location && (
                                                                <div className="flex items-center gap-2">
                                                                    <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                                    <span>
                                                                        Pickup:{' '}
                                                                        {
                                                                            parsedOrder.pickup_location
                                                                        }
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {parsedOrder.orders &&
                                                            parsedOrder.orders
                                                                .length > 0 && (
                                                                <div className="space-y-2">
                                                                    {parsedOrder.orders.map(
                                                                        (
                                                                            order,
                                                                            idx,
                                                                        ) => (
                                                                            <div
                                                                                key={
                                                                                    idx
                                                                                }
                                                                                className="rounded-xl border bg-muted/40 p-3 space-y-1.5"
                                                                            >
                                                                                <div className="flex items-center justify-between gap-2">
                                                                                    <div className="flex items-center gap-2 font-medium">
                                                                                        <Package className="h-4 w-4 shrink-0 text-emerald-500" />
                                                                                        <span>
                                                                                            {order.product_name ||
                                                                                                'Unspecified product'}
                                                                                        </span>
                                                                                    </div>
                                                                                    <span className="rounded bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                                                                                        Qty:{' '}
                                                                                        {order.quantity ??
                                                                                            1}
                                                                                    </span>
                                                                                </div>

                                                                                {order.delivery_date && (
                                                                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                                                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                                                                                        <span>
                                                                                            {
                                                                                                order.delivery_date
                                                                                            }
                                                                                        </span>
                                                                                    </div>
                                                                                )}

                                                                                {order.delivery_address && (
                                                                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                                                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                                                                                        <span>
                                                                                            {
                                                                                                order.delivery_address
                                                                                            }
                                                                                        </span>
                                                                                    </div>
                                                                                )}

                                                                                {order.dedication && (
                                                                                    <div className="flex items-start gap-2 text-xs text-muted-foreground">
                                                                                        <MessageSquareHeart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-500" />
                                                                                        <span className="italic">
                                                                                            &ldquo;
                                                                                            {
                                                                                                order.dedication
                                                                                            }
                                                                                            &rdquo;
                                                                                        </span>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        ),
                                                                    )}
                                                                </div>
                                                            )}

                                                        <div className="pt-1">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                onClick={() =>
                                                                    openOrderModal(
                                                                        parsedOrder,
                                                                    )
                                                                }
                                                                className="bg-emerald-600 text-white hover:bg-emerald-500"
                                                            >
                                                                <PlusCircle className="mr-1.5 h-4 w-4" />
                                                                Create Order
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="prose dark:prose-invert max-w-none">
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

                            {sending && (
                                <div className="flex justify-start">
                                    <div className="rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">
                                        GrazingBox AI is thinking...
                                    </div>
                                </div>
                            )}

                            <div ref={bottomRef} />
                        </div>
                    )}
                </main>

                {/* Message Input */}
                {activeConversation && (
                    <footer className="border-t p-4">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                send();
                            }}
                            className="mx-auto flex max-w-3xl gap-3"
                        >
                            <Input
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder="Paste order details or ask GrazingBox AI..."
                                disabled={sending}
                                className="flex-1 h-11"
                            />

                            <Button
                                type="submit"
                                disabled={sending || !message.trim()}
                                className="h-11 px-5"
                            >
                                <Send className="mr-2 h-4 w-4" />
                                {sending ? 'Thinking...' : 'Send'}
                            </Button>
                        </form>
                    </footer>
                )}
            </div>

            <AddOrder
                open={orderModalOpen}
                onOpenChange={setOrderModalOpen}
                initialData={selectedOrder}
                hideTrigger
                onSuccess={() => toast.success('Order has been added!')}
            />
        </div>
    </AppLayout>
    );
}
