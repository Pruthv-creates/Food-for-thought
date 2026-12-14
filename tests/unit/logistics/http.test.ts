// @vitest-environment node
import { test, expect, vi, afterEach } from "vitest";
import {
  CheckoutResponse,
} from "@/contracts/logistics";
import * as api from "@/lib/logistics/ordering";
import { fixtureCart, fixtureTracking } from "@/lib/logistics/fixtures";

async function call(
  handler: typeof api.checkoutPost,
  path: string,
  body?: object,
  persona = "riya",
) {
  const request = new Request("http://localhost/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { "x-persona": persona },
    body: JSON.stringify(body),
  });
  const response = await handler(request, {});
  return response.json();
}
afterEach(() => {
  vi.useRealTimers();
});
test("T12 • team checkout receipt is stable across retries and belongs to Riya", async () => {
  const cart = await fixtureCart("riya");
  const input = {
    deliverTo: "drop_point",
    dropPointId: "b",
    paymentMethodId: "UPI",
    confirmToken: cart.confirmToken,
  };
  const place = () => call(api.checkoutPost, "checkout", input);
  const receipt = CheckoutResponse.parse((await place()).data);
  expect(receipt.order.isDemo).toBe(true);
  expect(receipt.order.totalPaise).toBe(cart.bill.total);
  expect((await place()).data).toEqual(receipt);
  const otp = receipt.shelfBag?.otp;
  expect(otp).toMatch(/^\d{4}$/);
  expect((await fixtureTracking("riya", receipt.order.id)).bag?.otp).toBe(otp);
  await expect(fixtureTracking("meera", receipt.order.id)).rejects.toThrow("FORBIDDEN");
});
