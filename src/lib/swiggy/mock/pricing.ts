/**
 * Mock bill constants (integer paise). They imitate a Swiggy Food bill for the prototype.
 * The unit-economics numbers shown on the ops panel come from Arpita's
 * lib/engine/economics/constants.ts (PRD 9), not from here.
 */

/** Platform fee ₹14.90 + 18% GST = ₹17.58 per order (PRD 9). */
export const PLATFORM_FEE_PAISE = 1758;
/** GST on restaurant food. */
export const FOOD_GST_RATE = 0.05;
/** Instamart: ₹30 delivery below ₹199. */
export const INSTAMART_FEE_PAISE = 3000;
export const INSTAMART_FREE_ABOVE_PAISE = 19900;
