"use client";

import { Notifications, notifications } from "@mantine/notifications";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import type { ReactNode } from "react";

interface ToastItem {
  title: string;
  description?: string;
  variant?: "success" | "error" | "info";
}

function toast(item: ToastItem) {
  const Icon = item.variant === "success" ? CheckCircle2 : item.variant === "error" ? AlertCircle : Info;
  notifications.show({
    title: item.title,
    message: item.description ?? "",
    color: item.variant === "success" ? "emerald" : item.variant === "error" ? "red" : "gray",
    icon: <Icon size={16} />,
    autoClose: 4500,
    withCloseButton: true,
    radius: "sm",
  });
}

export function useToast() { return { toast }; }

export function ToastProvider({ children }: { children: ReactNode }) {
  return <>{children}<Notifications position="bottom-right" limit={4} zIndex={1000} /></>;
}
