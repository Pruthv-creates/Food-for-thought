import React from "react";
import { cn } from "./cn";

export type AvatarTone = "brand" | "fresh" | "blush";

export interface AvatarMember {
  id: string;
  name: string;
  initials?: string;
  tone?: AvatarTone;
}

export interface AvatarStackProps {
  members: AvatarMember[];
  max?: number;
  className?: string;
}

const toneClasses: Record<AvatarTone, string> = {
  brand: "bg-brand-soft text-brand-text",
  fresh: "bg-fresh-soft text-fresh-text",
  blush: "bg-blush-soft text-blush-text",
};

const defaultTones: AvatarTone[] = ["brand", "fresh", "blush"];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

/**
 * Overlapping avatar initials stack with +N overflow counter.
 */
export function AvatarStack({
  members,
  max = 4,
  className,
}: AvatarStackProps) {
  const visible = members.slice(0, max);
  const overflow = Math.max(0, members.length - max);

  return (
    <div
      aria-label={`${members.length} members`}
      className={cn("inline-flex items-center -space-x-2", className)}
    >
      {visible.map((member, index) => {
        const tone = member.tone ?? defaultTones[index % defaultTones.length];
        return (
          <span
            key={member.id}
            title={member.name}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface text-[11px] font-extrabold tracking-tight",
              toneClasses[tone],
            )}
          >
            {member.initials ?? getInitials(member.name)}
          </span>
        );
      })}
      {overflow > 0 && (
        <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-surface bg-surface-elevated px-1.5 text-[11px] font-extrabold text-ink tnum">
          +{overflow}
        </span>
      )}
    </div>
  );
}

