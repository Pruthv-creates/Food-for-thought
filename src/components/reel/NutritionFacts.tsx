import { cn } from "@/components/ui";
import type { MenuItem } from "@/contracts/swiggy";
import { nutritionOf, type Range } from "@/lib/ai/nutrition";

const span = ([low, high]: Range, unit = "") => (low === high ? `${low}${unit}` : `${low}–${high}${unit}`);

/** Calories and macros of a dish as rough ranges (D-030). Shows nothing when we can't estimate it. */
export function NutritionFacts({ item }: { item: MenuItem }) {
  const n = nutritionOf(item);
  if (!n) return null;
  const facts: [string, string][] = [["Calories", span(n.kcal)]];
  if (n.proteinG) facts.push(["Protein", span(n.proteinG, " g")]);
  if (n.carbsG) facts.push(["Carbs", span(n.carbsG, " g")]);
  if (n.fatG) facts.push(["Fat", span(n.fatG, " g")]);
  const weight = n.grams && (n.grams >= 1000 ? `${n.grams / 1000} kg` : `${n.grams} g`);
  const each = n.kcal.map((k) => Math.round(k / n.servings / 10) * 10) as Range;
  return (
    <div className="mt-3 rounded-md bg-canvas px-3 py-2.5">
      <dl className={cn("flex", facts.length > 2 ? "justify-between gap-2" : "gap-8")}>
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-[12px] text-muted">{label}</dt>
            <dd className="tnum whitespace-nowrap text-[13px] font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-[12px] leading-snug text-muted">
        {n.source === "listed" ? "Listed by the restaurant" : `Our rough estimate for about ${weight}`}
        {n.servings > 1 && `. Feeds about ${n.servings}, so ${span(each)} kcal each`}
      </p>
    </div>
  );
}
