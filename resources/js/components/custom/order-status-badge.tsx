import React from "react";
import { cn } from "@/lib/utils"; // optional helper for conditional classnames

type OrderStatus = "pending" | "in-progress" | "ready" | "completed";

interface OrderStatusBadgeProps {
  status: OrderStatus;
}

const statusColors: Record<OrderStatus, string> = {
  "pending": "border border-[#d6c3a8] bg-[#f2e8d5] text-[#5c4335]",
  "in-progress": "border border-[#d9aa79] bg-[#f5e4cd] text-[#6e3e14]",
  "ready": "border border-[#c99d80] bg-[#efe0d3] text-[#5a2f1a]",
  "completed": "border border-[#b89c8a] bg-[#e6d8cc] text-[#230d0b]",
};

// Helper to convert 'in-progress' → 'InProgress'
const toCamelCase = (str: string) =>
  str
    .split("-")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({ status }) => {
  return (
    <span
      className={cn(
        "px-2 py-1 rounded-full text-xs font-semibold",
        statusColors[status]
      )}
    >
      {toCamelCase(status)}
    </span>
  );
};
