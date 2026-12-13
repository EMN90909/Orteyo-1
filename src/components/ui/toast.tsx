"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "error" | "info";
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => undefined,
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((item: Omit<ToastItem, "id">) => {
    const id = Math.random().toString(36).slice(2, 9);
    setItems((prev) => [...prev, { ...item, id }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {items.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex items-start gap-3 rounded-lg border border-[#e5e8e0] bg-[#ffffff] p-3.5 shadow-xl"
          >
            {item.variant === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-[#4ca56a] mt-0.5 shrink-0" />
            ) : item.variant === "error" ? (
              <AlertCircle className="h-4 w-4 text-[#c64843] mt-0.5 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-[#756ca0] mt-0.5 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#1a1d1a]">{item.title}</p>
              {item.description && (
                <p className="text-xs text-[#70776f] mt-0.5">{item.description}</p>
              )}
            </div>
            <button
              onClick={() => setItems((prev) => prev.filter((t) => t.id !== item.id))}
              className="text-[#70776f] hover:text-[#1a1d1a] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
