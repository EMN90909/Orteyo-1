import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "error" | "accent" | "purple";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-[#ffffff] text-[#70776f] border-[#e5e8e0]",
    success: "bg-[#4ca56a]/10 text-[#4ca56a] border-[#4ca56a]/30",
    warning: "bg-[#b67b2e]/10 text-[#b67b2e] border-[#b67b2e]/30",
    error: "bg-[#c64843]/10 text-[#c64843] border-[#c64843]/30",
    accent: "bg-[#4a8f5a]/10 text-[#4a8f5a] border-[#4a8f5a]/30",
    purple: "bg-[#756ca0]/10 text-[#756ca0] border-[#756ca0]/30",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium tracking-tight",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  if (s === "VERIFIED" || s === "PASSED" || s === "CONNECTED" || s === "DELIVERED" || s === "PAID" || s === "PUBLISHED") {
    return <Badge variant="success">{status}</Badge>;
  }
  if (s === "REJECTED" || s === "FAILED" || s === "ERROR" || s === "REVOKED") {
    return <Badge variant="error">{status}</Badge>;
  }
  if (s === "NEEDS_REVIEW" || s === "RETRYING" || s === "WARNING" || s === "DRAFT" || s === "PROCESSING" || s === "PENDING") {
    return <Badge variant="warning">{status}</Badge>;
  }
  if (s === "DEVELOPMENT_MOCK") {
    return <Badge variant="purple">DEV MOCK</Badge>;
  }
  return <Badge variant="default">{status}</Badge>;
}
