"use client";

import * as React from "react";
import { TextInput, Textarea as MantineTextarea, NativeSelect } from "@mantine/core";
import { cn } from "@/lib/utils";

const inputClass = "ort-field";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, size, ...props }, ref) => (
    <TextInput ref={ref} size="md" radius="sm" className={cn("min-w-0 w-full", className)}
      classNames={{ input: inputClass }} {...props} />
  )
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <MantineTextarea ref={ref} size="md" radius="sm" className={cn("min-w-0 w-full", className)}
      classNames={{ input: cn(inputClass, "min-h-[84px]") }} {...props} />
  )
);
Textarea.displayName = "Textarea";

// NativeSelect keeps the existing event-based onChange and option children contract.
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, size, children, ...props }, ref) => (
    <NativeSelect ref={ref} size="md" radius="sm" className={cn("min-w-0 w-full", className)}
      classNames={{ input: inputClass }} {...props}>{children}</NativeSelect>
  )
);
Select.displayName = "Select";
