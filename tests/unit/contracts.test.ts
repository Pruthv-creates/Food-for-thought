import { describe, expect, it } from "vitest";
import { Cart, CheckoutRequest, ConstraintCard, EconomicsBreakdown, RedeemRequest } from "@/contracts";

describe("contracts", () => {
  it("parse a sample cart", () => {
    const cart = Cart.parse({
      items: [{ itemId: "i1", restaurantId: "r1", name: "Paneer bowl", quantity: 2, unitPricePaise: 12000, totalPaise: 24000 }],
      restaurantIds: ["r1"],
      itemTotalPaise: 24000,
      deliveryFeePaise: 2900,
      platformFeePaise: 1758,
      taxesPaise: 1200,
      discountPaise: 0,
      totalPaise: 29858,
      couponCode: null,
      confirmToken: "abc12345xyz",
    });
    expect(cart.totalPaise).toBe(29858);
  });

  it("reject non-integer money", () => {
    expect(() => RedeemRequest.parse({ target: "food", orderAmountPaise: 199.5, idempotencyKey: "key-12345" })).toThrow();
  });

  it("parse the concierge example constraints", () => {
    const card = ConstraintCard.parse({
      people: 4,
      budgetTotalPaise: 50000,
      budgetIncludesFees: true,
      diet: ["jain"],
      proteinPreference: "high",
      allergies: [],
      deliverBy: "20:00",
      deliverTo: "hostel_gate",
      cuisineHints: [],
      missing: [],
    });
    expect(card.people).toBe(4);
  });

  it("default wallet use to zero at checkout", () => {
    const req = CheckoutRequest.parse({ deliverTo: "drop_point", dropPointId: "dp1", paymentMethodId: "upi", confirmToken: "abcdefgh" });
    expect(req.walletPaise).toBe(0);
  });

  it("parse an economics breakdown", () => {
    const b = EconomicsBreakdown.parse({
      scenario: "solo",
      foodPaise: 11000,
      batchSize: null,
      lines: [{ label: "Commission 20%", paise: 2200, source: "assumption" }],
      contributionPaise: -330,
    });
    expect(b.contributionPaise).toBe(-330);
  });
});
