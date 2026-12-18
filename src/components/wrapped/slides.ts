import type { Milestone, Wrapped } from "@/contracts/engine";
import { formatINR } from "@/lib/client/format";

export type SlideId = "intro" | "dish" | "pass" | "protein" | "saved" | "credit" | "rank" | "milestone" | "share";

export interface Slide {
  id: SlideId;
  /** Small line above the big one. */
  label: string;
  big: string;
  note: string;
  progress?: { value: number; target: number };
}

export function monthName(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });
}

export const isEmpty = (w: Wrapped) => !w.topDish && w.passMeals === 0 && w.proteinTotalG === 0;

/** The unfinished milestone that is closest to done. */
export function nextMilestone(milestones: Milestone[]): Milestone | undefined {
  return milestones
    .filter((m) => !m.unlockedAt && m.progress > 0 && m.progress < m.target)
    .sort((a, b) => b.progress / b.target - a.progress / a.target)[0];
}

/** Only slides with something good to say: a zero or a low rank is left out, never shown. */
export function buildSlides(w: Wrapped, milestones: Milestone[]): Slide[] {
  const month = monthName(w.month);
  const campus = w.campusFallback;
  const slides: Slide[] = [
    campus
      ? { id: "intro", label: "Campus Wrapped", big: `${month} on campus`, note: "What everyone ate this month. Order twice in a month to get your own." }
      : { id: "intro", label: "Food Wrapped", big: `Your ${month}, on a plate`, note: "Here is how you ate this month." },
  ];

  if (w.topDish) {
    slides.push({
      id: "dish",
      label: campus ? "The campus favourite" : "Your top dish",
      big: w.topDish,
      note: campus ? "Ordered more than anything else." : "Good taste. You ordered it the most.",
    });
  }
  if (w.passMeals > 0) {
    slides.push({
      id: "pass",
      label: "Hostel Pass",
      big: `${w.passMeals.toLocaleString("en-IN")} ${w.passMeals === 1 ? "meal" : "meals"}`,
      note: campus ? "Delivered to campus shelves in shared runs." : "Delivered to your shelf in shared runs.",
    });
  }
  if (w.proteinTotalG > 0) {
    slides.push({
      id: "protein",
      label: "Protein",
      big: `About ${protein(w.proteinTotalG)}`,
      note: "Our estimate from the meals in this month.",
    });
  }
  if (w.savedVsSoloPaise > 0) {
    slides.push({
      id: "saved",
      label: "Saved by sharing",
      big: rupees(w.savedVsSoloPaise),
      note: "Estimated platform fees and single deliveries avoided, compared with ordering alone.",
    });
  }
  if (w.creditEarnedPaise > 0) {
    slides.push({
      id: "credit",
      label: campus ? "Credit back to students" : "Credit back to you",
      big: rupees(w.creditEarnedPaise),
      note:
        w.creditUsedPaise > 0
          ? `From skipped meals and refunds. ${rupees(w.creditUsedPaise)} is already used.`
          : "From skipped meals and refunds. It's in the wallet, ready to use.",
    });
  }
  if (rankText(w)) {
    slides.push({ id: "rank", label: "On campus", big: rankText(w)!, note: "By number of meals this month." });
  }
  const next = campus ? undefined : nextMilestone(milestones);
  if (next) {
    slides.push({
      id: "milestone",
      label: "Almost there",
      big: `${next.target - next.progress} to go`,
      note: `${next.title}. Reward: ${next.rewardText}.`,
      progress: { value: next.progress, target: next.target },
    });
  }
  slides.push({ id: "share", label: "", big: "Share your month", note: "" });
  return slides;
}

export interface ShareOptions {
  money: boolean;
  protein: boolean;
}

export interface ShareCard {
  title: string;
  dish: string | null;
  facts: { label: string; value: string }[];
}

/** What goes on the picture. Money and protein are private, so they appear only when switched on. */
export function shareCard(w: Wrapped, show: ShareOptions): ShareCard {
  const facts: ShareCard["facts"] = [];
  if (w.passMeals > 0) facts.push({ label: "Pass meals", value: w.passMeals.toLocaleString("en-IN") });
  if (rankText(w)) facts.push({ label: "On campus", value: rankText(w)! });
  if (show.protein && w.proteinTotalG > 0) facts.push({ label: "Protein (estimate)", value: protein(w.proteinTotalG) });
  if (show.money && w.savedVsSoloPaise > 0) facts.push({ label: "Saved by sharing (estimate)", value: rupees(w.savedVsSoloPaise) });
  if (show.money && w.creditEarnedPaise > 0) facts.push({ label: "Credit back", value: rupees(w.creditEarnedPaise) });
  return { title: w.campusFallback ? `Campus ${monthName(w.month)}` : `My ${monthName(w.month)}`, dish: w.topDish, facts };
}

const rupees = (paise: number) => formatINR(Math.round(paise / 100) * 100);
const protein = (grams: number) =>
  grams >= 10_000 ? `${Math.round(grams / 1000).toLocaleString("en-IN")} kg` : `${grams.toLocaleString("en-IN")} g`;

function rankText(w: Wrapped): string | null {
  if (w.campusPercentile === null || w.campusPercentile < 50) return null;
  return `Top ${Math.max(1, 100 - Math.round(w.campusPercentile))}%`;
}
