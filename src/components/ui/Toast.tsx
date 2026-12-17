"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "./cn";

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const variantStyles: Record<ToastVariant, string> = {
  success: "border-fresh/40 bg-surface text-ink",
  error: "border-danger/40 bg-surface text-ink",
  warning: "border-warning/40 bg-surface text-ink",
  info: "border-brand/40 bg-surface text-ink",
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === "success") {
    return (
      <CheckCircle2
        size={20}
        strokeWidth={1.75}
        className="text-fresh shrink-0"
        aria-hidden="true"
      />
    );
  }
  if (variant === "error") {
    return (
      <AlertCircle
        size={20}
        strokeWidth={1.75}
        className="text-danger shrink-0"
        aria-hidden="true"
      />
    );
  }
  if (variant === "warning") {
    return (
      <AlertCircle
        size={20}
        strokeWidth={1.75}
        className="text-warning shrink-0"
        aria-hidden="true"
      />
    );
  }
  return (
    <Info
      size={20}
      strokeWidth={1.75}
      className="text-brand shrink-0"
      aria-hidden="true"
    />
  );
}

/**
 * Provides toast notifications via `useToast()`.
 */
export function ToastProvider({
  children,
  bottomOffsetClassName = "bottom-5",
}: {
  children: React.ReactNode;
  bottomOffsetClassName?: string;
}) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const prefersReducedMotion = useReducedMotion();

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({ title, description, variant = "info", durationMs = 3500 }: ToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, variant }]);
      if (durationMs > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, durationMs);
      }
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className={cn(
          "pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-4",
          bottomOffsetClassName,
        )}
      >
        <AnimatePresence>
          {toasts.map((item) => (
            <motion.div
              key={item.id}
              role="status"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
              className={cn(
                "pointer-events-auto flex w-full max-w-[400px] items-start gap-3 rounded-lg border p-3.5 shadow-sheet",
                variantStyles[item.variant],
              )}
            >
              <div className="pt-0.5">
                <ToastIcon variant={item.variant} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-ink">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-[13px] text-muted">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="inline-flex h-11 w-11 -mr-2 -my-2 items-center justify-center rounded-md text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
              >
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Hook to trigger toast notifications inside ToastProvider.
 */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}

