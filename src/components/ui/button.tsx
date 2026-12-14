"use client";

import * as React from "react";
import { Button as MantineButton } from "@mantine/core";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading, disabled, children, type, ...props }, ref) => {
    const variants = {
      primary: { variant: "filled", color: "emerald" },
      secondary: { variant: "default", color: "gray" },
      outline: { variant: "outline", color: "gray" },
      ghost: { variant: "subtle", color: "gray" },
      danger: { variant: "light", color: "red" },
    } as const;
    const sizes = { sm: "h-9 px-3", md: "h-10 px-4", lg: "h-11 px-5" };
    return (
      <MantineButton ref={ref} {...variants[variant]} type={type ?? "submit"}
        radius="sm" size={size} loading={loading} disabled={disabled}
        aria-busy={!!loading} className={cn("ort-button text-sm font-medium", sizes[size], className)}
        classNames={{ label: "gap-2" }} {...props}>
        {children}
      </MantineButton>
    );
  }
);
Button.displayName = "Button";
