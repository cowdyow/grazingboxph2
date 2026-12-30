import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { CustomerType } from "@/types/customer";
import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Props = {
  customer: CustomerType;
};

async function copyToClipboard(text: string): Promise<boolean> {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Fall back to execCommand below.
        }
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();

    try {
        return document.execCommand("copy");
    } catch {
        return false;
    } finally {
        document.body.removeChild(textarea);
    }
}

export default function CustomerDetail({ customer }: Props) {
    const [copied, setCopied] = useState(false);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, []);

    const handleCopyUsername = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        const username = customer.username?.trim();
        if (!username) return;

        const ok = await copyToClipboard(username);
        if (ok) {
            setCopied(true);
            toast.success(`Copied username: ${username}`);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            timeoutRef.current = setTimeout(() => setCopied(false), 1500);
        } else {
            toast.error("Failed to copy username.");
        }
    };

    return (
        <div className="inline-flex items-center gap-1">
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="link" className="h-auto p-0 text-[#7c4421] hover:text-[#4a2611]">
                    {customer.username} / {customer.name}
                    </Button>
                </AlertDialogTrigger>

                <AlertDialogContent>
                    <AlertDialogHeader>
                    <AlertDialogTitle>Customer Details</AlertDialogTitle>
                    <AlertDialogDescription>
                        Information for {customer.name}
                    </AlertDialogDescription>
                    </AlertDialogHeader>

                    <div className="space-y-2 text-sm mt-2">
                    <div>
                        <span className="font-medium">Username:</span> {customer.username}
                    </div>
                    <div>
                        <span className="font-medium">Address:</span> {customer.address}
                    </div>
                    <div>
                        <span className="font-medium">Phone:</span> {customer.phone}
                    </div>
                    <div>
                        <span className="font-medium">Source:</span> {customer.source}
                    </div>
                    </div>

                    <AlertDialogFooter>
                    <AlertDialogCancel>Close</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {customer.username && (
                <button
                    type="button"
                    onClick={handleCopyUsername}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#7c4421]/70 transition-colors hover:bg-[#7c4421]/10 hover:text-[#4a2611] dark:text-[#dec7b6]/70 dark:hover:bg-[#dec7b6]/10 dark:hover:text-[#dec7b6]"
                    title={`Copy username (${customer.username})`}
                    aria-label={`Copy username ${customer.username}`}
                >
                    {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                        <Copy className="h-3.5 w-3.5" />
                    )}
                </button>
            )}
        </div>
    );
}
