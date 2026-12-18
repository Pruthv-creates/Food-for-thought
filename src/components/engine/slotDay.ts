const istDate = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** "1:10 PM" for today, "1:10 PM tomorrow" once today's slot has passed. */
export function slotDayLabel(slot: { label: string; slotStartsAt: string }, now = Date.now()): string {
  const day = istDate(new Date(slot.slotStartsAt).getTime());
  if (day === istDate(now)) return slot.label;
  return day === istDate(now + 86_400_000) ? `${slot.label} tomorrow` : `${slot.label}, ${day}`;
}
