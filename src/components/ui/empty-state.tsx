import React from "react";
import { Skeleton as MantineSkeleton, Paper } from "@mantine/core";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <MantineSkeleton radius="sm" className={cn("min-h-4", className)} />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Paper withBorder radius="md" className="flex flex-col items-center justify-center border-dashed bg-[var(--bg-secondary)] px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#e5e8e0] bg-[#ffffff] text-[#70776f]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#1a1d1a]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#70776f]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Paper>
  );
}
