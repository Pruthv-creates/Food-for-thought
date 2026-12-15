/**
 * McpGateway: Swiggy MCP over Streamable HTTP (live mode). Implemented in P3.2.
 * Until then every call fails with NOT_IMPLEMENTED; set SWIGGY_MODE=mock.
 */
import type { Persona } from "@/contracts/common";
import { ApiError } from "@/lib/api/respond";
import type { SwiggyGateway } from "../gateway";

const notYet = async (): Promise<never> => {
  throw new ApiError("NOT_IMPLEMENTED", "Live Swiggy mode is not ready yet. Set SWIGGY_MODE=mock.", 501);
};

export class McpGateway implements SwiggyGateway {
  readonly mode = "live" as const;
  constructor(readonly persona: Persona) {}
  searchRestaurants = notYet;
  getMenu = notYet;
  searchMenu = notYet;
  getCart = notYet;
  updateCart = notYet;
  flushCart = notYet;
  listCoupons = notYet;
  applyCoupon = notYet;
  removeCoupon = notYet;
  getPaymentOptions = notYet;
  placeOrder = notYet;
  getOrder = notYet;
  trackOrder = notYet;
  listOrders = notYet;
  dineoutSearch = notYet;
  dineoutSlots = notYet;
  dineoutBook = notYet;
  instamartSearch = notYet;
  instamartCart = notYet;
}
