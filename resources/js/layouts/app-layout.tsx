import AddOrder from '@/components/dashboard/add-order';
import AppLayoutTemplate from '@/layouts/app/app-header-layout';
import { type BreadcrumbItem } from '@/types';
import { usePage } from '@inertiajs/react';
import { PlusIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { toast, Toaster } from 'sonner';

interface FlashMessages {
    success?: string;
    error?: string;
    warning?: string;
}

interface PageProps {
    flash?: FlashMessages;
    [key: string]: any;
}

interface AppLayoutProps {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}

export default function AppLayout({ children, breadcrumbs, ...props }: AppLayoutProps) {
    const { props: pageProps } = usePage<PageProps>();
    const { flash } = pageProps;
    const [addOrderOpen, setAddOrderOpen] = useState(false);

    useEffect(() => {
        if (!flash) return;

        if (flash.success) toast.success(flash.success);
        if (flash.error) toast.error(flash.error);
        if (flash.warning) toast.error(flash.warning);
    }, [flash]);

    return (
        <>
            <AppLayoutTemplate breadcrumbs={breadcrumbs} {...props}>
                <div className="py-4">{children}</div>
            </AppLayoutTemplate>

            {/* Floating Add Order button (available on every page using AppLayout) */}
            <button
                type="button"
                onClick={() => setAddOrderOpen(true)}
                aria-label="Add Order"
                title="Add Order"
                className="fixed right-5 bottom-5 z-40 inline-flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-espresso text-sm font-semibold text-ivory shadow-[0_10px_28px_-6px_rgba(35,13,11,0.45)] ring-1 ring-ivory/15 transition hover:-translate-y-0.5 hover:bg-roast active:translate-y-0 sm:w-auto sm:px-5 dark:bg-ivory dark:text-espresso dark:hover:bg-oat"
            >
                <PlusIcon className="h-5 w-5" />
                <span className="hidden sm:inline">Add Order</span>
            </button>

            <AddOrder
                open={addOrderOpen}
                onOpenChange={setAddOrderOpen}
                hideTrigger
            />

            <Toaster
                position="bottom-right"
                offset={{ bottom: 80, right: 20 }}
                richColors
            />
        </>
    );
}
