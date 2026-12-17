"use client";

import { useState, type ReactNode } from "react";
import { Leaf, SearchX } from "lucide-react";
import type { ReelMatch, ReelTextRequest } from "@/contracts/ai";
import { DineoutBooking, InstamartCart, type DineoutSlot, type MenuItem, type Restaurant } from "@/contracts/swiggy";
import { callApi, messageOf } from "@/components/ai/api";
import type { Diet } from "@/contracts/common";
import { nutritionOf, perPerson } from "@/lib/ai/nutrition";
import { Button, Card, Chip, DietMark, EmptyState, PriceTag, type DietVariant } from "@/components/ui";
import { formatINR } from "@/lib/client/format";
import { NutritionFacts } from "./NutritionFacts";
import { TextSearch } from "./ReelEntry";

const GUESTS = 2;
/** From here on we point to a lighter choice, per person. */
const FILLING_KCAL = 500;

type Props = {
  match: ReelMatch;
  diet: Diet | undefined;
  /** The dish being put in the cart, if any. */
  ordering: string | null;
  onOrder: (item: MenuItem) => void;
  onText: (request: ReelTextRequest) => void;
  /** Turns the Healthier filter on. */
  onHealthier: () => void;
};

/** Second step of /reel: one view per outcome. */
export function ReelResult(props: Props) {
  const { match } = props;
  return (
    <div className="space-y-4">
      {match.dietNote && <p className="rounded-md bg-fresh-soft px-4 py-3 text-[14px] leading-snug">{match.dietNote}</p>}
      <Better {...props} />
      <Outcome {...props} />
    </div>
  );
}

/** The healthier choice comes first when it was asked for. It is an offer next to the reel's dish, never a "don't eat this". */
function Better({ match, ordering, onOrder }: Props) {
  if (!match.healthier) return null;
  if (!match.healthier.length) return <p className="rounded-md bg-fresh-soft px-4 py-3 text-[14px] leading-snug">We found no lighter dish that fits you nearby right now.</p>;
  return (
    <section aria-label="A better option for you" className="space-y-4 pb-3">
      <Title sub="Lighter or with more protein, by our estimate.">Here&apos;s a better option for you</Title>
      {match.healthier.map((h) => <DishCard key={h.item.id} {...h} nearestMatch={false} ordering={ordering} onOrder={onOrder} />)}
    </section>
  );
}

/** Under a filling dish, while the Healthier filter is off. */
function LighterPrompt({ item, match, onHealthier }: { item: MenuItem | undefined } & Pick<Props, "match" | "onHealthier">) {
  const n = item && nutritionOf(item);
  if (match.healthier || !n || perPerson(n).kcal < FILLING_KCAL) return null;
  return (
    <Button variant="secondary" fullWidth onClick={onHealthier}>
      <Leaf size={18} strokeWidth={1.75} aria-hidden="true" className="text-fresh-text" />
      Eating healthy? See a better option
    </Button>
  );
}

function Outcome({ match, diet, ordering, onOrder, onText, onHealthier }: Props) {
  const { dishName, restaurantName, sameRestaurant: same, nearby, dineout, recipeCart, guesses, saveToEatlist } = match;
  const dish = dishName ?? "this dish";
  const above = new Set(match.healthier?.map((h) => h.item.id)); // shown as the better option already
  const dishes = nearby.filter((n) => !above.has(n.item.id)).map((n) => <DishCard key={n.item.id} {...n} ordering={ordering} onOrder={onOrder} />);

  if (match.outcome === "same_restaurant" && same) {
    return (
      <>
        <Title>{same.restaurant.isOpen ? "Found it. This place delivers to you." : `${same.restaurant.name} is closed right now`}</Title>
        <DishCard {...same} ordering={ordering} onOrder={onOrder} />
        <LighterPrompt item={same.item} match={match} onHealthier={onHealthier} />
        {dishes.length > 0 && (
          <>
            <h3 className="pt-2 text-[16px] font-extrabold">Open near you</h3>
            {dishes}
          </>
        )}
      </>
    );
  }

  if (match.outcome === "nearby_match") {
    const close = nearby.every((n) => n.nearestMatch);
    const here = close ? `The closest we found to ${dish} near you` : `${dish} near you`;
    if (!nearby.length) {
      const fits = match.alsoFits.filter((a) => !above.has(a.item.id));
      const others = `${diet && diet !== "other" ? DIET[diet] : "Veg"} dishes near you`;
      return (
        <>
          {/* The diet note has already said that there is nothing like it. */}
          {match.dietNote && fits.length > 0 ? <Title>{others}</Title> : <Title sub={fits.length ? `${others}:` : undefined}>Nothing like {dish} near you right now</Title>}
          {fits.map((a) => <DishCard key={a.item.id} {...a} nearestMatch={false} ordering={ordering} onOrder={onOrder} />)}
          <TextSearch label="Try another dish" placeholder="Dish name" onText={onText} />
        </>
      );
    }
    // With a diet note the place may well deliver and only have nothing this student eats, so don't blame the distance.
    const away = match.dietNote ? null : restaurantName && saveToEatlist;
    return (
      <>
        <Title sub={away ? here : undefined}>{away ? `${restaurantName} doesn't deliver here` : here}</Title>
        {dishes}
        <LighterPrompt item={nearby[0].item} match={match} onHealthier={onHealthier} />
      </>
    );
  }

  if (match.outcome === "dineout" && dineout) {
    return (
      <>
        <Title sub={saveToEatlist ? `${saveToEatlist.name} isn't on Dineout, so here is a similar place.` : undefined}>Book a table</Title>
        <TableCard {...dineout} />
      </>
    );
  }

  if (match.outcome === "recipe" && recipeCart) {
    return (
      <>
        <Title>Cook {dish} yourself</Title>
        <RecipeCard cart={recipeCart} />
      </>
    );
  }

  if (match.outcome === "unsure") {
    return (
      <>
        <Title sub={guesses.length ? "The reel isn't clear, so tell us." : "We couldn't read this reel."}>Which dish is it?</Title>
        {guesses.length > 0 && (
          <div role="group" aria-label="Our guesses" className="flex flex-wrap gap-2">
            {guesses.map((g) => (
              <Chip key={g} onClick={() => onText({ dish: g })}>{g}</Chip>
            ))}
          </div>
        )}
        <TextSearch label={guesses.length ? "Something else?" : "Dish name"} placeholder="Dish name" onText={onText} />
      </>
    );
  }

  return (
    <>
      <EmptyState illustration={<SearchX size={24} strokeWidth={1.75} aria-hidden="true" />} title="No food in this one" description="Try another reel, or search for what you feel like eating." />
      <TextSearch label="Search for a dish" placeholder="Dish name" onText={onText} />
    </>
  );
}

function Title({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div>
      <h2 className="text-[22px] font-extrabold leading-tight tracking-tight">{children}</h2>
      {sub && <p className="mt-1 text-[15px] text-muted">{sub}</p>}
    </div>
  );
}

const facts = (parts: (string | null | false | undefined)[]) => parts.filter(Boolean).join(" · ");
const DIET: Record<DietVariant, string> = { veg: "Veg", jain: "Jain", egg: "Egg", nonveg: "Non-veg", vegan: "Vegan" };

function DishCard({ restaurant: r, item, nearestMatch, why, ordering, onOrder }: { restaurant: Restaurant; item: MenuItem; nearestMatch: boolean; /** What makes it the healthier choice. */ why?: string } & Pick<Props, "ordering" | "onOrder">) {
  const tag = item.dietTags.find((t) => t !== "veg" && t !== "other");
  const diet: DietVariant = tag ?? (item.isVeg ? "veg" : "nonveg");
  return (
    <Card role="group" aria-label={item.name}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[17px] font-extrabold leading-snug">{item.name}</h3>
          <p className="text-[14px] leading-snug">{r.name}</p>
        </div>
        <PriceTag finalPaise={item.pricePaise} className="shrink-0" />
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted">
        <DietMark diet={diet} />
        {facts([DIET[diet], r.rating !== null && `${r.rating} ★`, r.etaMinutes !== null && `${r.etaMinutes} min`, r.distanceKm !== null && `${r.distanceKm} km`, nearestMatch && "Nearest match"])}
      </p>
      {why && <p className="mt-2 text-[14px] font-semibold leading-snug text-fresh-text">{why}</p>}
      <NutritionFacts item={item} />
      <Button fullWidth className="mt-3" disabled={!r.isOpen || ordering !== null} loading={ordering === item.id} onClick={() => onOrder(item)}>
        {r.isOpen ? "Order this" : "Closed now"}
      </Button>
    </Card>
  );
}

function slotLabel(slot: DineoutSlot) {
  const day = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });
  const at = new Date(slot.startsAt);
  const time = at.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).toUpperCase();
  return `${day(at) === day(new Date()) ? "Today" : day(at)}, ${time}`;
}

function TableCard({ restaurant: r, slots }: NonNullable<ReelMatch["dineout"]>) {
  const [slotId, setSlotId] = useState(slots[0]?.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<DineoutBooking | null>(null);
  const slot = slots.find((s) => s.id === slotId);

  async function book() {
    setBusy(true);
    setError(null);
    try {
      setBooking(await callApi("/api/swiggy/dineout/book", DineoutBooking, { restaurantId: r.id, slotId, guests: GUESTS }));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h3 className="text-[17px] font-extrabold leading-snug">{r.name}</h3>
      <p className="mt-1 text-[13px] text-muted">
        {facts([r.cuisines.join(", "), r.rating !== null && `${r.rating} ★`, r.distanceKm !== null && `${r.distanceKm} km`, r.costForTwoPaise !== null && `${formatINR(r.costForTwoPaise)} for two`])}
      </p>
      {r.offers[0] && <p className="mt-2 text-[14px] font-semibold text-fresh-text">{r.offers[0]}</p>}
      {booking && slot ? (
        <div role="status" className="mt-4 rounded-md bg-fresh-soft p-4 text-[14px] leading-snug">
          <p className="text-[16px] font-extrabold">{booking.status === "CONFIRMED" ? "Table booked" : "Booking sent"}</p>
          <p className="mt-1">Table for {booking.guests}, {slotLabel(slot)}.</p>
          {booking.isDemo && <p className="mt-1">This is a demo booking. The restaurant was not contacted.</p>}
        </div>
      ) : (
        <>
          <div role="group" aria-label="Time" className="mt-4 flex flex-wrap gap-2">
            {slots.map((s) => (
              <Chip key={s.id} selected={s.id === slotId} onClick={() => setSlotId(s.id)}>{slotLabel(s)}</Chip>
            ))}
          </div>
          {error && <p role="alert" className="mt-3 text-[14px] text-danger">{error}</p>}
          <Button fullWidth className="mt-4" loading={busy} disabled={!slot} onClick={() => void book()}>Book a table for {GUESTS}</Button>
        </>
      )}
    </Card>
  );
}

function RecipeCard({ cart }: { cart: NonNullable<ReelMatch["recipeCart"]> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [basket, setBasket] = useState<InstamartCart | null>(null);

  async function fill() {
    setBusy(true);
    setError(null);
    try {
      setBasket(await callApi("/api/swiggy/instamart/cart", InstamartCart, { items: cart.items.map((i) => ({ productId: i.product.id, quantity: i.quantity })) }));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h3 className="text-[16px] font-extrabold">Ingredients from Instamart</h3>
      <ul className="mt-2 divide-y divide-border text-[15px]">
        {cart.items.map(({ product: p, quantity }) => (
          <li key={p.id} className="flex justify-between gap-3 py-2">
            <span>
              {quantity > 1 && `${quantity} × `}
              {p.name} <span className="text-[13px] text-muted">{p.quantityLabel}</span>
            </span>
            <span className="tnum">{formatINR(p.pricePaise * quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-1 space-y-1 border-t border-border pt-3 text-[15px]">
        <div className="flex justify-between text-muted">
          <dt>Delivery</dt>
          <dd className="tnum">{cart.deliveryFeePaise ? formatINR(cart.deliveryFeePaise) : "Free"}</dd>
        </div>
        <div className="flex justify-between text-[17px] font-extrabold">
          <dt>Total</dt>
          <dd className="tnum">{formatINR(basket?.totalPaise ?? cart.totalPaise)}</dd>
        </div>
      </dl>
      {cart.missing.length > 0 && <p className="mt-3 text-[14px] text-muted">Instamart doesn&apos;t have: {cart.missing.join(", ")}.</p>}
      {basket ? (
        <div role="status" className="mt-4 rounded-md bg-fresh-soft p-4 text-[14px] leading-snug">
          <p className="text-[16px] font-extrabold">Your basket is ready</p>
          <p className="mt-1">{basket.isDemo ? "This is a demo basket. Nothing was ordered or charged." : "Open Instamart in the Swiggy app to pay. Nothing has been ordered yet."}</p>
        </div>
      ) : (
        <>
          {error && <p role="alert" className="mt-3 text-[14px] text-danger">{error}</p>}
          <Button fullWidth className="mt-4" loading={busy} onClick={() => void fill()}>Add all to my basket</Button>
        </>
      )}
    </Card>
  );
}
