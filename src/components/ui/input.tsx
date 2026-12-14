import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-md border border-[#e5e8e0] bg-white px-3 py-1.5 text-sm text-[#1a1d1a] placeholder:text-[#70776f]/60 focus:border-[#146447] focus:outline-none focus:ring-1 focus:ring-[#146447]/40 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[84px] w-full rounded-md border border-[#e5e8e0] bg-white px-3 py-2 text-sm text-[#1a1d1a] placeholder:text-[#70776f]/60 focus:border-[#146447] focus:outline-none focus:ring-1 focus:ring-[#146447]/40 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-md border border-[#e5e8e0] bg-white px-3 py-1.5 text-sm text-[#1a1d1a] focus:border-[#146447] focus:outline-none focus:ring-1 focus:ring-[#146447]/40 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
