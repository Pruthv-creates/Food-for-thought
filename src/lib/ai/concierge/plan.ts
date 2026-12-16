/**
 * Concierge step 2: ConstraintCard → a real cart.
 * Code searches, filters, prices and checks. The model only chooses among dishes that already passed the filters (pick.ts).
 * Every price shown comes from the gateway's cart, and every sentence shown is written here from facts.
 */
import type { ConciergePlanRequest, ConciergeProposal, ConstraintCard } from "@/contracts/ai";
import type { Cart, MenuItem } from "@/contracts/swiggy";
import { ApiError } from "@/lib/api/respond";
import { formatINR } from "@/lib/client/format";
import type { SwiggyGateway } from "@/lib/swiggy/gateway";
import { assertBudget, assertDiet, assertEta } from "../guardrails";
import type { AIClient } from "../types";
import { time12 } from "./card";
import { dietsOf, findDishes, scoreDish, type Dish } from "./candidates";
import { arrange, askForPicks, coversDiets, pickInCode, shortlist, type Lines } from "./pick";
import { splitCart } from "./shares";

const MAX_SWAPS = 5;
const DAY = 1440;

export type PlanContext = { gw: SwiggyGateway; at: { lat: number; lng: number }; client?: AIClient; now?: number };
type Asked = ConstraintCard & { people: number; budgetTotalPaise: number };

export async function planConcierge({ constraints, swap }: ConciergePlanRequest, ctx: PlanContext): Promise<ConciergeProposal> {
  if (constraints.people === null || constraints.budgetTotalPaise === null)
    throw new ApiError("BAD_REQUEST", "Tell me how many people and the total budget first.", 400);
  const started = performance.now();
  const run = new Plan(constraints as Asked, ctx);
  const proposal = swap ? await run.swap(swap) : await run.plan();
  console.info(
    JSON.stringify({ event: "concierge_plan", swap: Boolean(swap), status: proposal.status, ms: Math.round(performance.now() - started), asks: run.asks, dropped: run.dropped, quotes: run.quotes }),
  );
  return proposal;
}

class Plan {
  asks = 0;
  dropped = 0;
  quotes = 0;
  private readonly diets;
  private readonly now: number;
  private readonly minutesLeft: number | null;
  private known: ReadonlyMap<string, MenuItem> = new Map();
  private dishes = new Map<string, Dish>();
  /** Meals that arrive in time. */
  private pool = new Map<string, Dish>();
  private light: Dish[] = [];
  private inCart: Lines | null = null;

  constructor(
    private readonly card: Asked,
    private readonly ctx: PlanContext,
  ) {
    this.now = ctx.now ?? Date.now();
    this.diets = dietsOf(card);
    this.minutesLeft = minutesUntil(card.deliverBy, this.now);
  }

  async plan(): Promise<ConciergeProposal> {
    const { card, diets } = this;
    const meals = await this.search();
    if (!meals.length) return this.none("no_match", `No open restaurant near campus has a meal that fits ${this.wants()}. Try removing one of those.`);
    if (!this.pool.size) {
      const fastest = Math.min(...meals.map((d) => d.restaurant.etaMinutes ?? Infinity));
      if (!Number.isFinite(fastest)) return this.none("no_match", "The restaurants that fit don't say how long they take, so I can't promise a time.");
      const earliestBy = clock(this.now, Math.ceil(fastest / 5) * 5 + 5);
      return { ...this.none("too_late", `Nothing that fits can reach you by ${time12(card.deliverBy!)}. The earliest I can do is ${time12(earliestBy)}.`), earliestBy };
    }
    if (!this.servingEveryone(card.people).length)
      return this.none("no_match", `No single restaurant near campus serves ${diets.diets.join(" and ")} meals together. Try ordering for one diet at a time.`);

    // When even the cheapest food is far over budget, there is nothing for the AI to choose.
    const hopeless = this.itemTotal(this.servingEveryone(card.people)[0]) > card.budgetTotalPaise * 1.5;
    const lines = hopeless ? null : await this.choose();
    let cart = lines && (await this.fitBudget(lines));
    if (!cart) {
      const cheapest = await this.cheapest(card.people);
      if (assertBudget(cheapest, card.budgetTotalPaise).length) return this.overBudget(cheapest);
      cart = cheapest;
    }
    return this.accept(cart);
  }

  private async choose(): Promise<Lines | null> {
    const { card, pool } = this;
    const { diets } = this.diets;
    const list = shortlist([...pool.values()], card, diets);
    const asked = await askForPicks({ card, list, known: this.known, client: this.ctx.client });
    this.asks = asked.asks;
    this.dropped = asked.dropped.length;
    const maxRestaurants = this.ctx.gw.mode === "live" ? 1 : undefined; // a real Swiggy cart holds one restaurant
    return (asked.lines && arrange(asked.lines, pool, diets, card.people, maxRestaurants)) ?? pickInCode(list, pool, diets, card.people);
  }

  /** Replaces one dish with the closest-priced one from the same restaurant. No AI. */
  async swap({ itemId, seen }: { itemId: string; seen: string[] }): Promise<ConciergeProposal> {
    const cart = await this.ctx.gw.getCart();
    const line = cart.items.find((i) => i.itemId === itemId);
    if (!line) throw changed();
    await this.search();
    const before: Lines = new Map(cart.items.map((i) => [i.itemId, i.quantity]));
    this.inCart = before;

    const options = [...this.pool.values()]
      .filter((d) => d.restaurantId === line.restaurantId && !before.has(d.id) && !seen.includes(d.id))
      .filter((d) => {
        const rest = [...before.keys()].filter((id) => id !== itemId).flatMap((id) => this.pool.get(id) ?? []);
        return coversDiets([...rest, d], this.diets.diets, this.card.people);
      })
      .filter((d) => estimate(cart, (d.pricePaise - line.unitPricePaise) * line.quantity) <= this.card.budgetTotalPaise)
      .sort((a, b) => Math.abs(a.pricePaise - line.unitPricePaise) - Math.abs(b.pricePaise - line.unitPricePaise) || scoreDish(b, this.card) - scoreDish(a, this.card));
    for (const d of options.slice(0, 2)) {
      const next = await this.quote(replace(before, itemId, d.id));
      if (!assertBudget(next, this.card.budgetTotalPaise).length) return this.accept(next);
    }
    const same = options.length ? await this.quote(before) : cart;
    return this.accept(same, [`No other dish at this restaurant fits, so I kept ${line.name}.`]);
  }

  private async search(): Promise<Dish[]> {
    const { known, meals, light } = await findDishes(this.ctx.gw, this.card, this.ctx.at);
    const onTime = (d: Dish) => !assertEta([d.restaurant], this.minutesLeft).length;
    this.known = known;
    this.dishes = new Map([...light, ...meals].map((d) => [d.id, d]));
    this.pool = new Map(meals.filter(onTime).map((d) => [d.id, d]));
    this.light = light.filter(onTime);
    return meals;
  }

  /** Puts exactly these dishes in the cart, applies the best coupon and returns the gateway's bill. */
  private async quote(lines: Lines): Promise<Cart> {
    const { gw } = this.ctx;
    this.quotes++;
    if (!this.inCart) await gw.flushCart(); // the plan replaces whatever was in this persona's cart
    const removed = [...(this.inCart?.keys() ?? [])].filter((id) => !lines.has(id)).map((id) => [id, 0] as const);
    const cart = await gw.updateCart([...removed, ...lines].map(([itemId, quantity]) => ({ itemId, quantity, restaurantId: this.known.get(itemId)!.restaurantId })));
    this.inCart = lines;

    const best = (await gw.listCoupons()).filter((c) => c.applicable && (c.discountPaise ?? 0) > 0).sort((a, b) => b.discountPaise! - a.discountPaise!)[0];
    if (best && best.code !== cart.couponCode) {
      try {
        if ((await gw.applyCoupon(best.code)).totalPaise > cart.totalPaise) await gw.removeCoupon();
      } catch (e) {
        if (!(e instanceof ApiError)) throw e; // a refused coupon only means no discount
      }
    }
    return gw.getCart();
  }

  /** Over budget: swap the most expensive dish for the cheapest valid one, at most five times. null if that is not enough. */
  private async fitBudget(start: Lines): Promise<Cart | null> {
    let lines = start;
    let cart = await this.quote(lines);
    let swaps = 0;
    while (assertBudget(cart, this.card.budgetTotalPaise).length) {
      let saved = 0;
      // Swap on paper until it should fit, then ask the gateway for the real bill.
      while (swaps < MAX_SWAPS && estimate(cart, -saved) > this.card.budgetTotalPaise) {
        const next = this.cheaper(lines);
        if (!next) break;
        saved += this.itemTotal(lines) - this.itemTotal(next);
        lines = next;
        swaps++;
      }
      if (!saved) return null;
      cart = await this.quote(lines);
    }
    return cart;
  }

  private cheaper(lines: Lines): Lines | null {
    const inUse = [...lines.keys()].map((id) => this.pool.get(id)!);
    const restaurants = new Set(inUse.map((d) => d.restaurantId));
    for (const dear of [...inUse].sort((a, b) => b.pricePaise - a.pricePaise)) {
      const rest = inUse.filter((d) => d !== dear);
      const alt = [...this.pool.values()]
        .filter((d) => restaurants.has(d.restaurantId) && d.pricePaise < dear.pricePaise && coversDiets([...rest, d], this.diets.diets, this.card.people))
        .sort((a, b) => a.pricePaise - b.pricePaise)[0];
      if (alt) return replace(lines, dear.id, alt.id);
    }
    return null;
  }

  private itemTotal = (lines: Lines) => [...lines].reduce((sum, [id, n]) => sum + this.known.get(id)!.pricePaise * n, 0);

  /** For each restaurant that can serve everyone: its cheapest dishes for `people`. Cheapest first. */
  private servingEveryone(people: number, from: Iterable<Dish> = this.pool.values()): Lines[] {
    const groups = new Map<string, Dish[]>();
    for (const d of [...from].sort((a, b) => a.pricePaise - b.pricePaise)) groups.set(d.restaurantId, [...(groups.get(d.restaurantId) ?? []), d]);
    return [...groups.values()]
      .flatMap((g) => arrange(new Map([[g[0].id, people]]), new Map(g.map((d) => [d.id, d])), this.diets.diets, people) ?? [])
      .sort((a, b) => this.itemTotal(a) - this.itemTotal(b));
  }

  /** The cheapest bill for a full meal each. Restaurants whose food alone costs ₹60 more than the best so far cannot win on fees. */
  private async cheapest(people: number): Promise<Cart> {
    let best: { cart: Cart; lines: Lines } | null = null;
    for (const lines of this.servingEveryone(people).slice(0, 6)) {
      if (best && this.itemTotal(lines) > this.itemTotal(best.lines) + 6000) break;
      const cart = await this.quote(lines);
      if (!best || cart.totalPaise < best.cart.totalPaise) best = { cart, lines };
    }
    return this.inCart === best!.lines ? best!.cart : this.quote(best!.lines);
  }

  /** Nothing is left in the cart: the student first chooses a bigger budget or fewer people, and we plan again. */
  private async overBudget(cheapest: Cart): Promise<ConciergeProposal> {
    const { people, budgetTotalPaise: budget } = this.card;
    const meals = await this.mostPeopleWithin(this.pool.values(), people - 1);
    const under = meals ?? (await this.mostPeopleWithin(this.light, people));
    await this.ctx.gw.flushCart();
    const each = Math.ceil(cheapest.totalPaise / people / 100) * 100;
    const first = `${formatINR(budget)} can't cover ${people === 1 ? "a full meal" : `${people} full meals`} once fees and taxes are added.`;
    return {
      ...this.none("over_budget", `${first} The cheapest that fits is ${formatINR(cheapest.totalPaise)}${people > 1 ? `, about ${formatINR(each)} each` : ""}.`),
      ...this.details([cheapest, ...(under ? [under] : [])]),
      cheapestThatFits: { ...cheapest, confirmToken: null },
      bestUnderBudget: under && { ...under, confirmToken: null },
      notes: [...this.notes([]), ...(under && !meals ? ["What fits your budget is a snack, not a full meal."] : [])],
    };
  }

  private async mostPeopleWithin(from: Iterable<Dish>, max: number): Promise<Cart | null> {
    const dishes = [...from];
    const budget = this.card.budgetTotalPaise;
    const price = Math.min(...dishes.map((d) => d.pricePaise));
    for (let n = Math.min(max, Math.floor(budget / price)), tries = 0; n >= 1 && tries < 4; n--, tries++) {
      for (const lines of this.servingEveryone(n, dishes).slice(0, 2)) {
        if (this.itemTotal(lines) > budget * 1.3) continue;
        const cart = await this.quote(lines);
        if (!assertBudget(cart, budget).length) return cart;
      }
    }
    return null;
  }

  /** The last gate. Runs every guardrail on the cart the gateway actually holds. */
  private accept(cart: Cart, extraNotes: string[] = []): ConciergeProposal {
    const { card, diets } = this;
    const dishes = cart.items.flatMap((i) => this.pool.get(i.itemId) ?? []);
    const violations = [
      ...(dishes.length === cart.items.length ? [] : ["The cart holds a dish that was not checked"]),
      ...(cart.items.reduce((n, i) => n + i.quantity, 0) === card.people ? [] : ["The cart does not hold one meal per person"]),
      ...assertDiet(dishes, diets.diets, card.people),
      ...assertBudget(cart, card.budgetTotalPaise),
      ...assertEta(dishes.map((d) => d.restaurant), this.minutesLeft),
    ];
    if (violations.length || !cart.confirmToken) {
      console.error(JSON.stringify({ event: "guardrail_block", violations }));
      throw changed();
    }
    const { restaurants, ...details } = this.details([cart]);
    const eta = Math.max(...restaurants.map((r) => r.etaMinutes ?? 0));
    const left = card.budgetTotalPaise - cart.totalPaise;
    const known = cart.items.every((i) => this.known.get(i.itemId)!.proteinG !== null);
    const protein = Math.round(cart.items.reduce((sum, i) => sum + (this.known.get(i.itemId)!.proteinG ?? 0) * i.quantity, 0) / card.people);
    const meals = card.people === 1 ? "One meal" : `${card.people} meals`;
    return {
      status: "ok",
      cart,
      shares: splitCart(cart, card.people),
      explanation:
        `${meals} from ${restaurants.map((r) => r.name).join(" and ")} for ${formatINR(cart.totalPaise)}, ${left ? `${formatINR(left)} under` : "exactly"} your budget.` +
        (known ? ` About ${protein} g protein each${eta ? `, arriving in about ${eta} min` : ""}.` : eta ? ` Arrives in about ${eta} min.` : ""),
      violations: [],
      confirmToken: cart.confirmToken,
      bestUnderBudget: null,
      cheapestThatFits: null,
      ...details,
      restaurants,
      notes: [...extraNotes, ...this.notes(dishes)],
      earliestBy: null,
    };
  }

  private details(carts: Cart[]) {
    const ids = new Set(carts.flatMap((c) => c.items.map((i) => i.itemId)));
    const rows = [...ids].flatMap((id) => this.dishes.get(id) ?? []);
    return { dishes: rows.map(({ restaurant: _r, craving: _c, ...item }) => (void _r, void _c, item)), restaurants: [...new Map(rows.map((d) => [d.restaurantId, d.restaurant])).values()] };
  }

  private notes(dishes: Dish[]): string[] {
    const { card, diets } = this;
    const notes: string[] = [];
    if (diets.assumed && diets.diets[0] === "veg") notes.push("You didn't mention a diet, so I kept it veg.");
    if (dishes.length && card.proteinPreference === "high" && dishes.some((d) => d.proteinG === null)) notes.push("Not every dish here lists its protein, so I can't promise a number.");
    if (dishes.length && card.cuisineHints.length && !dishes.some((d) => d.craving)) notes.push(`I couldn't find ${card.cuisineHints.join(" or ")} that fits everything you asked for, so I picked other dishes.`);
    if (dishes.length && diets.diets.length > 1 && card.people >= diets.diets.length) notes.push("There is at least one dish for each diet in your group. Check that the split is right.");
    if (card.allergies.length) notes.push(`I left out dishes that mention ${card.allergies.join(" or ")}, but menus don't list everything. For an allergy, check with the restaurant.`);
    return notes;
  }

  private wants() {
    const { card, diets } = this;
    return [diets.diets.join(" and "), ...(card.allergies.length ? [`without ${card.allergies.join(" or ")}`] : [])].join(" ");
  }

  private none(status: ConciergeProposal["status"], explanation: string): ConciergeProposal {
    return {
      status, explanation, cart: null, shares: [], violations: [], confirmToken: null, bestUnderBudget: null, cheapestThatFits: null,
      dishes: [], restaurants: [], notes: this.notes([]), earliestBy: null,
    };
  }
}

const changed = () => new ApiError("CONFLICT", "Your cart changed while I was checking it. Tap Find food again.", 409);
const replace = (lines: Lines, from: string, to: string): Lines => {
  const next: Lines = new Map();
  for (const [id, n] of lines) next.set(id === from ? to : id, (next.get(id === from ? to : id) ?? 0) + n);
  return next;
};

/** What a cart would cost if its food cost `delta` more. Only used to decide what to price next. */
const estimate = (cart: Cart, delta: number) => cart.totalPaise + Math.round(delta * (1 + (cart.itemTotalPaise ? cart.taxesPaise / cart.itemTotalPaise : 0)));

const istMinutes = (now: number) => Math.floor(now / 60_000 + 330) % DAY;

/** Minutes until "HH:MM" IST. Up to 12 hours ago means it has passed (negative); further back means tomorrow, such as 00:30 typed at 11 PM. */
export function minutesUntil(deliverBy: string | null, now: number): number | null {
  if (deliverBy === null) return null;
  const [h, m] = deliverBy.split(":").map(Number);
  const diff = h * 60 + m - istMinutes(now);
  return diff < -DAY / 2 ? diff + DAY : diff;
}

function clock(now: number, plusMinutes: number) {
  const t = (Math.ceil(istMinutes(now) / 5) * 5 + plusMinutes) % DAY;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
