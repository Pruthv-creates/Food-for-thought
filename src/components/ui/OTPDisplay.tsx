"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "./cn";

export interface OTPDisplayProps {
  code: string;
  label?: string;
  className?: string;
}

/**
 * Large tabular shelf-pickup OTP display with one-tap copy.
 */
export function OTPDisplay({
  code,
  label = "Drop-point shelf OTP",
  className,
}: OTPDisplayProps) {
  const [copied, setCopied] = useState(false);
  const digits = code.split("");

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4 shadow-card",
        className,
      )}
    >
      <div>
        <p className="text-[12px] font-semibold uppercase tracking-wider text-muted">
          {label}
        </p>
        <div
          aria-label={`OTP code ${digits.join(" ")}`}
          className="mt-1.5 flex items-center gap-2 tnum"
        >
          {digits.map((digit, index) => (
            <span
              key={`${index}-${digit}`}
              className="flex h-11 w-10 items-center justify-center rounded-md bg-brand-soft text-[22px] font-extrabold text-brand-text"
            >
              {digit}
            </span>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "OTP copied" : "Copy OTP"}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[13px] font-semibold text-ink hover:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
      >
        {copied ? (
          <>
            <Check size={20} strokeWidth={1.75} className="text-fresh-text" aria-hidden="true" />
            <span className="text-fresh-text">Copied</span>
          </>
        ) : (
          <>
            <Copy size={20} strokeWidth={1.75} aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
}

