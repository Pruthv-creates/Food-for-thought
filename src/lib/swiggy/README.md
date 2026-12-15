# src/lib/swiggy

Owner: Pruthvi (D3)

The Swiggy gateway: one interface (`SwiggyGateway` in `gateway.ts`) for Swiggy Food, Dineout and Instamart.

- `SWIGGY_MODE=mock` (default): `mock/MockGateway.ts`. Fixtures from `fixtures/swiggy/`, an in-memory cart per persona, no network, no login. Every order is a demo order (`isDemo: true`).
- `SWIGGY_MODE=live`: `mcp/McpGateway.ts` (P3.2). Until then every call returns `501 NOT_IMPLEMENTED`.

## How to call it

**From client code (pages, components): use HTTP.** Send the `x-persona` header. Every response is `{ ok: true, data }` or `{ ok: false, error: { code, message } }`. Shapes are in `src/contracts/swiggy.ts`.

```ts
const res = await fetch("/api/swiggy/restaurants?query=biryani", { headers: { "x-persona": "riya" } });
const { ok, data } = await res.json(); // data: Restaurant[]
```

**From server code (your route handlers, AI tools): call the gateway directly.**

```ts
import { getGateway } from "@/lib/swiggy/gateway";
import { getPersona } from "@/lib/api/persona";

const gw = getGateway(getPersona(req));
const cart = await gw.updateCart([{ itemId: "r_udupi_tiffins_i04", restaurantId: "r_udupi_tiffins", quantity: 2 }]);
const order = await gw.placeOrder({ confirmToken: cart.confirmToken!, paymentMethodId: "upi" });
```

Don't import from `mock/` outside this folder. Use `getGateway()` so the live swap needs no change on your side.

## Endpoints

| Method | Path | Body / query | Returns |
| --- | --- | --- | --- |
| GET | `/api/swiggy/status` | | `SwiggyStatus` |
| GET | `/api/swiggy/restaurants` | `query`, `lat`, `lng` (lat/lng default to campus) | `Restaurant[]` (nearest open first) |
| GET | `/api/swiggy/restaurants/:id/menu` | | `Menu` (404 `NOT_FOUND` if unknown) |
| GET | `/api/swiggy/menu-search` | `query` (required), `lat`, `lng` | `MenuItem[]` (max 50) |
| GET | `/api/swiggy/cart` | | `Cart` |
| POST | `/api/swiggy/cart` | `CartUpdate`: `{ items: [{ itemId, restaurantId, quantity }] }` | `Cart` |
| DELETE | `/api/swiggy/cart` | | empty `Cart` |
| GET | `/api/swiggy/coupons` | | `Coupon[]` (`applicable` for the current cart) |
| POST / DELETE | `/api/swiggy/coupons/apply` | `{ code }` / none | `Cart` |
| GET | `/api/swiggy/payment-options` | | `PaymentOption[]` |
| POST | `/api/swiggy/orders` | `{ confirmToken, paymentMethodId }` | `Order` (201) |
| GET | `/api/swiggy/orders` | `limit` (1–50, default 20) | `Order[]` newest first, incl. seeded history |
| GET | `/api/swiggy/orders/:id` | | `Order` |
| GET | `/api/swiggy/orders/:id/track` | | `OrderTrack` |
| GET | `/api/swiggy/dineout/restaurants` | `query`, `lat`, `lng` | `DineoutRestaurant[]` |
| GET | `/api/swiggy/dineout/restaurants/:id/slots` | `date` (YYYY-MM-DD), `guests` | `DineoutSlot[]` |
| POST | `/api/swiggy/dineout/book` | `{ restaurantId, slotId, guests }` | `DineoutBooking` (201) |
| GET | `/api/swiggy/instamart/search` | `query` (empty = all) | `InstamartProduct[]` |
| POST | `/api/swiggy/instamart/cart` | `{ items: [{ productId, quantity }] }` | `InstamartCart` (a price quote) |

## Rules worth knowing

- **Money is integer paise.** Mock bill: item total + delivery fee per restaurant + ₹17.58 platform fee + 5% GST − coupon. Constants are in `mock/pricing.ts`.
- **Cart:** `POST` sets quantities for the items you send and leaves the others. Quantity `0` removes an item. Items from several restaurants stay grouped by restaurant, in the order they were added. A closed restaurant or an out-of-stock item gives `409 CONFLICT`. An unknown item gives `404`. If the cart drops below a coupon's minimum, the coupon is removed.
- **`confirmToken`:** every cart change issues a new one, and it expires after 15 minutes. `POST /orders` with an old, foreign or made-up token gives `409 CONFIRM_TOKEN_INVALID`: show the cart again and let the student confirm. Retrying with the same token returns the same order, never a second one.
- **Tracking:** PLACED → PREPARING (1 min) → PICKED_UP (after prep time) → ARRIVING → DELIVERED (prep + travel, about 15–30 min). For demos, set `SWIGGY_MOCK_TIME_SCALE=20` to run 20× faster. Someone else's order returns `404`.
- **History:** Riya, Kabir and Meera have 12–18 delivered past orders each (`fixtures/swiggy/order-history.json`), dated relative to today. Ops and admin have none.
- **Dineout:** slots exist for today and the next 2 days (IST). Weekday 3–6 PM slots are `offPeak`. Slots in the past or less than 30 minutes away, or for more guests than the restaurant takes, are unavailable. A booked slot becomes unavailable.
- **State:** in memory, per server instance. It resets when the server restarts.
- **Latency:** 150–400 ms per call, simulated. It is off in tests.
