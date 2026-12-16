/** Who pays what. Pure, shared by the API and the /ask screen. The host is always first and takes the rounding remainder. */
import type { PersonShare } from "@/contracts/ai";
import type { Cart } from "@/contracts/swiggy";
import { splitEvenly } from "@/lib/client/format";

export type SplitMode = "equal" | "items";

/** Hands out one dish per person, in cart order. "items": each pays for their dish plus a proportional part of fees and discount. */
export function splitCart(cart: Cart, people: number, mode: SplitMode = "equal"): PersonShare[] {
  const servings = cart.items.flatMap((i) => Array.from({ length: i.quantity }, () => i));
  const own = Array.from({ length: people }, (_, p) => servings.filter((_, s) => s % people === p));
  let shares = splitEvenly(cart.totalPaise, people);
  if (mode === "items" && cart.itemTotalPaise > 0) {
    shares = own.map((items) => Math.floor((cart.totalPaise * items.reduce((sum, i) => sum + i.unitPricePaise, 0)) / cart.itemTotalPaise));
    shares[0] += cart.totalPaise - shares.reduce((a, b) => a + b, 0);
  }
  return own.map((items, p) => ({ personLabel: p === 0 ? "You" : `Person ${p + 1}`, sharePaise: shares[p], itemIds: items.map((i) => i.itemId) }));
}
