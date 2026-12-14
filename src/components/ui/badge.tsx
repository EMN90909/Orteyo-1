import * as React from "react";
import { Badge as MantineBadge } from "@mantine/core";
import { cn } from "@/lib/utils";
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "error" | "accent" | "purple";
}
export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const colors = { default: "gray", success: "emerald", warning: "yellow", error: "red", accent: "emerald", purple: "violet" };
  return <MantineBadge component="span" variant="light" color={colors[variant]} radius="sm" size="md" className={cn("normal-case tracking-normal font-medium", className)} classNames={{ label: "flex items-center gap-1 normal-case tracking-normal" }} {...props} />;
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
