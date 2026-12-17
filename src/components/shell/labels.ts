import type { Diet, ResidenceType } from "@/contracts/common";

export const RESIDENCE_LABELS: Record<ResidenceType, string> = {
  family: "With family",
  hostel_mess: "Hostel (with mess)",
  hostel_no_mess: "Hostel (no mess)",
  pg_meals: "PG (with meals)",
  pg_no_meals: "PG (no meals)",
  flat: "Shared flat",
};

export const DIET_LABELS: Record<Diet, string> = {
  veg: "Veg",
  nonveg: "Non-veg",
  jain: "Jain",
  egg: "Egg",
  vegan: "Vegan",
  other: "Any",
};
