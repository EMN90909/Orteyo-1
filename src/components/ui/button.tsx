"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading, disabled, children, ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[#146447] text-white hover:bg-[#104e38] active:bg-[#242924] shadow-sm border border-[#146447]",
      secondary:
        "bg-[#ffffff] text-[#1a1d1a] hover:bg-[#edf0e9] border border-[#e5e8e0]",
      outline:
        "bg-transparent text-[#1a1d1a] hover:bg-[#ffffff] border border-[#e5e8e0]",
      ghost:
        "bg-transparent text-[#70776f] hover:text-[#1a1d1a] hover:bg-[#ffffff]/70 border border-transparent",
      danger:
        "bg-[#c64843]/15 text-[#c64843] hover:bg-[#c64843]/25 border border-[#c64843]/40",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-9 px-3 text-sm rounded-md",
      md: "h-10 px-4 text-sm rounded-md",
      lg: "h-11 px-5 text-sm rounded-md",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        aria-busy={!!loading}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a8f5a]/60 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span className="h-3.5 w-3.5 animate-spin rounded-md border-2 border-current border-t-transparent" />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
