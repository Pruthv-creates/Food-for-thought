import { test } from "vitest";
import assert from "node:assert/strict";
import { terminal } from "@/lib/logistics/demo";
import {
  bill,
  menu,
  getGateway,
  orders,
  minute,
} from "@/lib/logistics/core";
import { checkout, track } from "@/lib/logistics/checkout";

test("paise arithmetic including coupons and wallet cap", () => {
  for (const coupon of ["", "CAMPUS50", "STUDY20"]) {
    const b = bill(menu, coupon, false, 1000);
    assert.equal(
      b.total,
      b.subtotal + b.delivery + b.platform + b.taxes - b.discount - b.credit,
    );
  }
  assert.throws(() => bill(menu, "", false, 30000), /WALLET_CAP/);
});
test("cart token checked, replay returns one order, wallet unavailable", () => {
  const req = {
    confirmToken: getGateway().getCart("0").confirmToken,
    deliverTo: "address" as const,
    paymentMethodId: "UPI",
  };
  assert.throws(
    () => checkout("0", { ...req, walletPaise: 1 }),
    /WALLET_UNAVAILABLE/,
  );
  assert.throws(
    () => checkout("0", { ...req, confirmToken: "invalid" }),
    /STALE_CART/,
  );
  const before = orders.size,
    o = checkout("0", req);
  assert.deepEqual(checkout("0", req), o);
  assert.equal(orders.size, before + 1);
  assert.equal(terminal(track(o.id, "0").state!), false);
  orders.get(o.id)!.placed -= minute;
  assert.equal(terminal(track(o.id, "0").state!), true);
  assert.ok(terminal("Collected") && terminal("Expired"));
});
