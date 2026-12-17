"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { ReelMatch, type ReelTextRequest } from "@/contracts/ai";
import type { ConstraintCard } from "@/contracts/ai";
import type { Diet, Persona } from "@/contracts/common";
import { Cart, type MenuItem, type Order } from "@/contracts/swiggy";
import { callApi, messageOf } from "@/components/ai/api";
import { ConfirmSheet } from "@/components/ai/ConfirmSheet";
import { OrderCard } from "@/components/ai/OrderCard";
import { Button, Card, Skeleton, cn, useToast } from "@/components/ui";
import { useActivePersona } from "@/lib/client/api";
import { useProfile } from "@/lib/client/hooks";
import { saveToEatlist } from "./eatlist";
import { Filters } from "./Filters";
import { shrink } from "./input";
import { ReelEntry } from "./ReelEntry";
import { ReelResult } from "./ReelResult";

/** Reel to Order (PRD F6): a screenshot or caption → the dish, a table or the ingredients → an explicit "Place order". */
export function ReelScreen() {
  const persona = useActivePersona();
  // The cart and the diet belong to the persona, so a switch starts again.
  return <Reel key={persona} persona={persona} />;
}

type Input = { file: File } | { text: ReelTextRequest };
type Choice = { diet: Diet | undefined; healthier: boolean };

function Reel({ persona }: { persona: Persona }) {
  const { toast } = useToast();
  const saved = useProfile().data?.diet;
  /** Chosen here. It holds for the next reels too, but the profile stays as it is. */
  const [picked, setPicked] = useState<Diet>();
  const [healthier, setHealthier] = useState(false);
  const diet = picked ?? saved;
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** The reel was read already and only a filter changed. */
  const [filtering, setFiltering] = useState(false);
  const [match, setMatch] = useState<ReelMatch | null>(null);
  const [error, setError] = useState<{ message: string; retry: () => void } | null>(null);
  const [ordering, setOrdering] = useState<string | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [deliverTo, setDeliverTo] = useState<ConstraintCard["deliverTo"]>("college_gate");
  const [order, setOrder] = useState<Order | null>(null);
  /** Goes up with every new request or reset, so a late answer to an old one is ignored. */
  const run = useRef(0);
  useEffect(() => () => void run.current++, []);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function find(input: Input, choice: Choice = { diet, healthier }) {
    const id = ++run.current;
    const again = "text" in input && input.text.seen !== undefined;
    setError(null);
    setFiltering(again);
    setBusy(true);
    if (!again) {
      setMatch(null);
      window.scrollTo?.({ top: 0 });
    }
    try {
      let body: unknown;
      if ("file" in input) {
        const form = new FormData();
        form.set("image", await shrink(input.file), "reel");
        if (choice.diet) form.set("diet", choice.diet);
        form.set("healthier", String(choice.healthier));
        body = form;
      } else body = { ...input.text, ...choice };
      const found = await callApi("/api/ai/reel", ReelMatch, body);
      if (id !== run.current) return;
      setMatch(found);
      const place = found.saveToEatlist;
      if (place && saveToEatlist(persona, place)) toast({ title: `Saved to your Eatlist${place.city ? ` for ${place.city}` : ""}`, description: place.name, variant: "success" });
    } catch (e) {
      if (id === run.current) setError({ message: messageOf(e), retry: () => void find(input, choice) });
    } finally {
      if (id === run.current) setBusy(false);
    }
  }

  function filter(change: Partial<Choice>) {
    const choice = { diet, healthier, ...change };
    setPicked(choice.diet);
    setHealthier(choice.healthier);
    if (match?.seen && match.outcome !== "unsure" && match.outcome !== "no_food") void find({ text: { seen: match.seen } }, choice);
  }

  async function putInCart(item: MenuItem) {
    const id = run.current;
    setOrdering(item.id);
    try {
      await callApi("/api/swiggy/cart", Cart, undefined, "DELETE"); // only this dish, not what an earlier order left behind
      const next = await callApi("/api/swiggy/cart", Cart, { items: [{ itemId: item.id, restaurantId: item.restaurantId, quantity: 1 }] });
      if (id === run.current) setCart(next);
    } catch (e) {
      if (id === run.current) toast({ title: "That dish couldn't be added", description: messageOf(e), variant: "error" });
    } finally {
      setOrdering(null);
    }
  }

  function reset() {
    run.current++;
    setPreview(null);
    setBusy(false);
    setMatch(null);
    setError(null);
    setCart(null);
    setOrder(null);
  }

  const filters = (
    <Filters diet={diet} healthier={healthier} disabled={(busy && !filtering) || ordering !== null} onDiet={(d) => filter({ diet: d })} onHealthier={(on) => filter({ healthier: on })} />
  );
  const text = (request: ReelTextRequest) => void find({ text: request });

  if (order) return <OrderCard order={order} again="Find another reel" onAgain={reset} />;
  if (!busy && !match && !error)
    return (
      <ReelEntry
        persona={persona}
        filters={filters}
        showMeat={diet === "nonveg"}
        onText={text}
        onFile={(file) => {
          setPreview(URL.createObjectURL(file));
          void find({ file });
        }}
      />
    );

  return (
    <div className="space-y-5" aria-busy={busy}>
      <div className="flex items-center gap-4">
        {preview && <Preview src={preview} busy={busy} />}
        <div className="min-w-0 flex-1">
          {busy && !filtering ? <Steps reading={preview !== null} /> : match && <Seen match={match} />}
          <Button variant="ghost" size="sm" className="-ml-3.5" onClick={reset}>{busy && !filtering ? "Cancel" : "Try another reel"}</Button>
        </div>
      </div>
      {match && filters}
      {error && (
        <Card role="alert">
          <p className="text-[15px] leading-relaxed">{error.message}</p>
          <Button variant="secondary" className="mt-3" onClick={error.retry}>Try again</Button>
        </Card>
      )}
      {busy && filtering && (
        <div role="status" className="space-y-4">
          <span className="sr-only">Finding dishes for you</span>
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-52 w-full" />
        </div>
      )}
      {match && !busy && !error && <ReelResult match={match} diet={diet} ordering={ordering} onOrder={(item) => void putInCart(item)} onText={text} onHealthier={() => filter({ healthier: true })} />}
      {cart?.confirmToken && (
        <ConfirmSheet
          card={{ deliverTo, missing: [] }}
          cart={cart}
          confirmToken={cart.confirmToken}
          onPlace={setDeliverTo}
          onClose={() => setCart(null)}
          onPlaced={(placed) => {
            setCart(null);
            setOrder(placed);
          }}
        />
      )}
    </div>
  );
}

/** The screenshot shrinks into a small card and shimmers while it is read. */
function Preview({ src, busy }: { src: string; busy: boolean }) {
  const calm = useReducedMotion();
  return (
    <motion.div initial={calm ? false : { scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: calm ? 0 : 0.35, ease: "easeOut" }} className="relative h-32 w-24 shrink-0 origin-top-left overflow-hidden rounded-md shadow-card">
      <Image src={src} alt="Your screenshot" fill unoptimized sizes="96px" className="object-cover" />
      {busy && !calm && (
        <motion.span aria-hidden className="absolute inset-y-0 w-full bg-gradient-to-r from-transparent via-white/50 to-transparent" initial={{ x: "-100%" }} animate={{ x: "100%" }} transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }} />
      )}
    </motion.div>
  );
}

function Seen({ match }: { match: ReelMatch }) {
  const name = match.dishName ?? match.restaurantName;
  if (!name || match.outcome === "unsure") return null;
  return (
    <p className="text-[14px] leading-snug text-muted">
      We saw
      <span className="block text-[16px] font-extrabold text-ink">{name}</span>
      {match.dishName && match.restaurantName && <span className="block">at {match.restaurantName}</span>}
    </p>
  );
}

const STEP_MS = 1300;

/** The API answers once, so these follow the clock. The last step stays until the answer is here. */
function Steps({ reading }: { reading: boolean }) {
  const steps = [...(reading ? ["Reading the reel"] : []), "Finding the dish", "Checking places near you"];
  const last = steps.length - 1;
  const [at, setAt] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setAt((n) => Math.min(n + 1, last)), STEP_MS);
    return () => clearInterval(timer);
  }, [last]);
  return (
    <div role="status">
      <span className="sr-only">Looking for your dish</span>
      <ol aria-hidden className="space-y-1.5 text-[15px]">
        {steps.map((s, i) => (
          <li key={s} className={cn("flex items-center gap-2", i === at ? "font-semibold" : "text-muted", i > at && "opacity-50")}>
            {i < at ? <Check size={16} className="text-fresh-text" /> : <Loader2 size={16} className={cn(i === at ? "motion-safe:animate-spin" : "opacity-0")} />}
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}
