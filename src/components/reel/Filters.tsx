"use client";

import { Leaf } from "lucide-react";
import type { Diet } from "@/contracts/common";
import { Chip, type DietVariant } from "@/components/ui";

const DIETS: [DietVariant, string][] = [["veg", "Veg"], ["vegan", "Vegan"], ["jain", "Jain"], ["egg", "Egg"], ["nonveg", "Non-veg"]];

type Props = {
  /** undefined until the profile is loaded. */
  diet: Diet | undefined;
  healthier: boolean;
  disabled?: boolean;
  onDiet: (diet: Diet) => void;
  onHealthier: (on: boolean) => void;
};

/** What the student eats, before a reel and on its result (D-028). It holds for this visit and doesn't change the profile. */
export function Filters({ diet, healthier, disabled, onDiet, onHealthier }: Props) {
  const current = diet === "other" ? "veg" : diet; // the server treats "other" as vegetarian too
  return (
    <div>
      <div role="group" aria-label="What do you eat?" className="flex flex-wrap gap-2">
        {DIETS.map(([value, label]) => (
          <Chip key={value} diet={value} selected={value === current} disabled={disabled} onClick={() => value !== current && onDiet(value)}>{label}</Chip>
        ))}
        <Chip icon={<Leaf size={16} strokeWidth={1.75} aria-hidden="true" />} selected={healthier} disabled={disabled} onClick={() => onHealthier(!healthier)}>Healthier</Chip>
      </div>
      {current === "nonveg" && <p className="mt-2 text-[13px] text-muted">Non-veg shows everything, veg dishes too.</p>}
    </div>
  );
}
