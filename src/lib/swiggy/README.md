# src/lib/swiggy

Owner: Pruthvi (D3)

The Swiggy gateway: one interface (`SwiggyGateway` in `gateway.ts`) for Swiggy Food, Dineout and Instamart.

- `SWIGGY_MODE=mock` (default): `mock/MockGateway.ts`. Fixtures from `fixtures/swiggy/`, an in-memory cart per persona, no network, no login. Every order is a demo order (`isDemo: true`).
- `SWIGGY_MODE=live`: `mcp/McpGateway.ts`. Swiggy's real MCP servers, after one login. See [Live mode](#live-mode).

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

## Live mode

MCP (Model Context Protocol) is a standard way for a program to call another service's tools. Swiggy runs one MCP server each for Food, Dineout and Instamart.

**This is a real Swiggy account.** Its real cart changes when you add food, plan with the Concierge or price a recipe. Real orders and bookings stay off unless `ALLOW_REAL_ORDERS=true`.

### Turn it on

1. In `.env.local` set `SWIGGY_MODE=live`, keep `ALLOW_REAL_ORDERS=false`, and restart `npm run dev`.
2. Open `http://localhost:3000/api/auth/swiggy/login` and log in with phone and OTP on Swiggy's page.
3. You return to `/ops?swiggy=connected`. `GET /api/swiggy/status` now shows the number of tools per server.

The login is saved in `.mcp-token.json` (gitignored, readable only by you) and renewed when it has less than a day left. Delete that file to log out.

### Files

| File | Job |
| --- | --- |
| `mcp/oauth.ts` | Login and token storage |
| `mcp/client.ts` | One connection per server; timeouts, retries, errors, logging |
| `mcp/tools.ts` | The Swiggy tools we call, with typed arguments |
| `mcp/mappers.ts` | Swiggy's answers → our contracts (pure functions) |
| `mcp/McpGateway.ts` | The `SwiggyGateway` methods, the cart rules and the real-money guard |

### What differs from mock mode

- **One account:** all personas share its cart and history. Each persona still gets its own `confirmToken`.
- **One restaurant per cart.** A second one gives `409 CONFLICT`.
- **No nutrition data:** `proteinG` and `kcal` are `null`. A dish counts as Jain or vegan only when its name, description or category says so.
- **Dishes with sizes** are added with Swiggy's default option, or the cheapest one in stock.
- **Address:** save an address named "College gate" in the Swiggy app. Search uses the campus coordinates, but menus and the bill need a saved address. Without "College gate" we use the one Swiggy suggests, and the delivery fee is for that place, not for campus.
- **Rate limit:** Swiggy does not publish one. On 16 Dec about 25 calls in a few seconds blocked the account on all three servers for more than 6 minutes. So searches and menus are remembered for 10 minutes, a menu is cut at 16 categories, the Concierge reads 5 menus (14 in mock mode), and after a refusal we stop calling for 30 seconds. Don't run load tests or evals in live mode.
- **Coupons:** Swiggy applies its best one by itself, and it can't be removed.
- **Platform fee** is part of `taxesPaise`, because Swiggy sends them as one number.
- **Order history** has no price per dish (0). `GET /orders/:id` has them only while Swiggy still sends the details.
- **Dineout:** only free tables are `available`. Paid deals need a payment step we don't have.

### Real orders (`ALLOW_REAL_ORDERS=true`)

Not possible on our account yet: we only support cash on delivery, and Swiggy offered it UPI and Swiggy Money but no cash (16 Dec). The rules, for an account with cash: up to ₹1,000 (Swiggy's limit), and only to the "College gate" address. The cart is read again just before ordering, and any change gives `CONFIRM_TOKEN_INVALID`. One `confirmToken` can never place two orders, and an order whose answer got lost is never sent again: the student is told to check the Swiggy app.

### Errors

If Swiggy cannot be reached or the login expired: `503 SWIGGY_UNAVAILABLE` with `details: { fallbackAvailable: true }`, so the screen can offer demo data. If Swiggy says no (closed, out of stock): `409 CONFLICT` with its reason.
