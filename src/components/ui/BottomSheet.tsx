"use client";

import React, { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "./cn";
import { useDialogFocus } from "./useDialogFocus";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Mobile-first bottom sheet with drag-to-dismiss, focus trap, scroll lock,
 * Escape key, and reduced-motion support.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: BottomSheetProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useDialogFocus(open, dialogRef, onClose);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 500) {
      onClose();
    }
  };

  if (typeof document === "undefined") return null;

  // On <body>, because a parent with a blur or a transform (the top bar) would move a fixed sheet off the screen.
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            aria-hidden="true"
            data-testid="bottom-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-scrim"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            initial={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: "spring", stiffness: 360, damping: 34 }
            }
            drag={prefersReducedMotion ? false : "y"}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.4 }}
            onDragEnd={handleDragEnd}
            className={cn(
              "relative z-10 w-full max-w-[430px] rounded-t-xl sm:rounded-xl bg-surface text-ink shadow-sheet border border-border",
              "max-h-[88dvh] flex flex-col focus:outline-none",
              className,
            )}
          >
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <span
                aria-hidden="true"
                className="h-1.5 w-10 rounded-full bg-border-strong"
              />
            </div>

            {(title || description) && (
              <div className="flex items-start justify-between gap-3 px-5 pt-2 pb-3 border-b border-border shrink-0">
                <div>
                  {title && (
                    <h2 id={titleId} className="text-[18px] font-extrabold text-ink">
                      {title}
                    </h2>
                  )}
                  {description && (
                    <p className="mt-0.5 text-[13px] text-muted">{description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sheet"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted hover:bg-brand-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand shrink-0 cursor-pointer"
                >
                  <X size={20} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            )}

            {!title && !description && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sheet"
                className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-md text-muted hover:bg-brand-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
              >
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}

            <div className="overflow-y-auto px-5 py-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
