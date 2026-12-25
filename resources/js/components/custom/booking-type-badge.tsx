import React from "react";
import { Badge } from "@/components/ui/badge";

type BookingType = "pickup" | "customer_booked" | "staff_booked";

interface BookingTypeBadgeProps {
  type: BookingType;
}

const bookingTypeMap: Record<
  BookingType,
  { label: string; className: string }
> = {
  pickup: {
    label: "Pick Up",
    className:
      "border-[#d6c09d] bg-[#f2e6cf] text-[#5c3d1e] dark:border-[#7a5b3e]/40 dark:bg-[#7a5b3e]/25 dark:text-[#e8cfa8]",
  },
  customer_booked: {
    label: "Customer Will Book",
    className:
      "border-[#cfa889] bg-[#efe0d3] text-[#5a2f1a] dark:border-[#8b4d2e]/40 dark:bg-[#8b4d2e]/25 dark:text-[#e6bf9f]",
  },
  staff_booked: {
    label: "I Will Book",
    className:
      "border-[#b89b87] bg-[#e6d8cc] text-[#230d0b] dark:border-[#6b4c3b]/50 dark:bg-[#4a2c20]/40 dark:text-[#e3cfc0]",
  },
};

export const BookingTypeBadge: React.FC<BookingTypeBadgeProps> = ({ type }) => {
  const booking = bookingTypeMap[type];

  if (!booking) return null;

  return (
    <Badge className={booking.className}>
      {booking.label}
    </Badge>
  );
};
