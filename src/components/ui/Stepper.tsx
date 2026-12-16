import React from "react";
import { Check } from "lucide-react";
import { cn } from "./cn";

export interface StepItem {
  id: string;
  label: string;
  description?: string;
  timestamp?: string;
}

export interface StepperProps {
  steps: StepItem[];
  /** Zero-based index of the currently active step. */
  currentStep: number;
  orientation?: "vertical" | "horizontal";
  className?: string;
}

/**
 * Order and delivery status stepper (vertical or compact horizontal).
 */
export function Stepper({
  steps,
  currentStep,
  orientation = "vertical",
  className,
}: StepperProps) {
  if (orientation === "horizontal") {
    return (
      <ol
        aria-label="Order progress"
        className={cn("flex w-full items-start justify-between gap-2", className)}
      >
        {steps.map((step, index) => {
          const isCompleted = index < currentStep;
          const isActive = index === currentStep;
          return (
            <li
              key={step.id}
              aria-current={isActive ? "step" : undefined}
              className="flex flex-1 flex-col items-center text-center"
            >
              <div className="flex w-full items-center">
                <div
                  className={cn(
                    "h-0.5 flex-1",
                    index === 0 ? "bg-transparent" : index <= currentStep ? "bg-fresh" : "bg-border",
                  )}
                />
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold transition-colors",
                    isCompleted && "bg-fresh text-on-fresh",
                    isActive && "bg-brand text-on-brand ring-4 ring-brand-soft",
                    !isCompleted && !isActive && "bg-surface border border-border-strong text-muted",
                  )}
                >
                  {isCompleted ? (
                    <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </span>
                <div
                  className={cn(
                    "h-0.5 flex-1",
                    index === steps.length - 1
                      ? "bg-transparent"
                      : index < currentStep
                        ? "bg-fresh"
                        : "bg-border",
                  )}
                />
              </div>
              <span
                className={cn(
                  "mt-1.5 text-[12px] leading-tight",
                  isActive ? "font-bold text-ink" : isCompleted ? "font-semibold text-fresh" : "text-muted",
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol aria-label="Order progress" className={cn("flex flex-col", className)}>
      {steps.map((step, index) => {
        const isCompleted = index < currentStep;
        const isActive = index === currentStep;
        const isLast = index === steps.length - 1;
        return (
          <li
            key={step.id}
            aria-current={isActive ? "step" : undefined}
            className="flex gap-3"
          >
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                  isCompleted && "bg-fresh text-on-fresh",
                  isActive && "bg-brand text-on-brand ring-4 ring-brand-soft",
                  !isCompleted && !isActive && "bg-surface border border-border-strong text-muted",
                )}
              >
                {isCompleted ? (
                  <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "my-1 w-0.5 flex-1 min-h-[20px]",
                    isCompleted ? "bg-fresh" : "bg-border",
                  )}
                />
              )}
            </div>
            <div className={cn("pb-4 flex-1", isLast && "pb-0")}>
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "text-[14px]",
                    isActive
                      ? "font-extrabold text-ink"
                      : isCompleted
                        ? "font-semibold text-ink"
                        : "font-semibold text-muted",
                  )}
                >
                  {step.label}
                </span>
                {step.timestamp && (
                  <span className="text-[12px] text-muted tnum">{step.timestamp}</span>
                )}
              </div>
              {step.description && (
                <p className="mt-0.5 text-[13px] text-muted">{step.description}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

