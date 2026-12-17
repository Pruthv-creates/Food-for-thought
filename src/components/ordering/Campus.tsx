"use client";
import {
  useEffect,
  useState,
  createContext,
  useContext,
  ReactNode,
  useRef,
  useSyncExternalStore,
  Suspense,
  type ReactElement,
} from "react";
import { usePathname } from "next/navigation";
import {
  ShoppingBag,
  MapPin,
  Clock3,
  Users,
  Utensils,
  Truck,
  GraduationCap,
  ChevronDown,
  Wallet,
  TicketPercent,
  CircleCheck,
  ArrowRight,
  Bike,
  Minus,
  Plus,
  Package,
  House,
} from "lucide-react";
import {
  people,
  personaIds,
  personaKey,
  points,
  money as rs,
  clock,
  slotLabel,
  terminal,
  Item,
} from "@/lib/logistics/demo";
import { Pools, Squads } from "./Groups";
import { api } from "./client";
import type { CheckoutResponse, CollectResult } from "@/contracts/logistics";
import type { fixtureCart, fixtureTracking } from "@/lib/logistics/fixtures";
import type { windowView, runView, shelfView } from "@/lib/logistics/present";
import "./ordering.css";
import { useRouter } from "next/navigation";
const Context = createContext<{
  me: (typeof people)[number];
  revision: number;
  id: string;
  act: <T>(url: string, body?: object, next?: (v: T) => void) => Promise<void>;
} | null>(null);
export const useCampus = () => useContext(Context)!;

const links = [
  ["checkout", "Checkout", ShoppingBag],
  ["drop/b", "Pickup shelf", Package],
  ["windows", "Drop windows", Clock3],
  ["pool", "Hostel pools", Users],
  ["squad/new", "Squad Table", Utensils],
  ["ops/runs", "Rider runs", Truck],
] as const;
export function countdown(t: number) {
  const seconds = Math.max(0, Math.ceil((t - Date.now()) / 1000));
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function useData<T>(
  url: string,
  interval = 0,
): [T, null] | [undefined, ReactElement] {
  const { revision } = useCampus(),
    [data, set] = useState<T>(),
    [error, fail] = useState(""),
    [retry, bump] = useState(0);
  useEffect(() => {
    if (!url) return;
    let alive = true,
      t: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const value = await api(url);
        if (alive) {
          set(value as T);
          fail("");
          if (interval && !terminal((value as { state: string }).state))
            t = setTimeout(load, interval);
        }
      } catch (e) {
        if (alive) fail(String(e));
      }
    }
    load();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [url, interval, revision, retry]);
  if (data !== undefined && !error) return [data, null];
  return [
    undefined,
    error ? (
      <div className="card">
        {error} <button onClick={() => bump(retry + 1)}>Retry</button>
      </div>
    ) : (
      <div className="card">Loading…</div>
    ),
  ];
}
export function Card({
  title,
  children,
  icon,
}: {
  title?: ReactNode;
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <section className="card">
      {title && (
        <h2>
          {icon}
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}
export function Row({ children }: { children: ReactNode }) {
  return <div className="row">{children}</div>;
}
export function Progress({ value, max }: { value: number; max: number }) {
  return <progress value={Math.min(value, max)} max={max} />;
}
export function Step({
  n,
  change,
}: {
  n: number;
  change: (n: number) => void;
}) {
  return (
    <div className="step">
      <button aria-label="Decrease" disabled={!n} onClick={() => change(n - 1)}>
        <Minus size={14} />
      </button>
      {n}
      <button
        aria-label="Increase"
        disabled={n >= 50}
        onClick={() => change(n + 1)}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
const subscribe = () => () => {};
export default function Campus() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <ClientOnly />
    </Suspense>
  );
}
function ClientOnly() {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return ready ? <Screen /> : <p>Loading…</p>;
}
function Screen() {
  const path = usePathname(),
    [, route, id] = path.split("/");
  const persona = route === "ops" ? "ops" : personaKey(localStorage.persona),
    [offline, off] = useState(() => !navigator.onLine),
    [revision, refresh] = useState(0),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const guard = useRef(false);
  const alertRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (error) alertRef.current?.scrollIntoView({ block: "center" });
  }, [error]);
  useEffect(() => {
    const sync = () => off(!navigator.onLine);

    window.addEventListener("offline", sync);
    window.addEventListener("online", sync);
    return () => {
      window.removeEventListener("offline", sync);
      window.removeEventListener("online", sync);
    };
  }, [route]);
  const me = persona ? people[+personaIds[personaKey(persona)]] : undefined;
  const [nextWindow, offer] = useState("");
  async function act<T>(url: string, body = {}, next?: (v: T) => void) {
    if (guard.current) return;
    guard.current = true;
    lock(true);
    offer("");
    fail("");
    try {
      const v = await api(url, body);
      next?.(v as T);
      refresh((n) => n + 1);
    } catch (e) {
      if (
        e instanceof Error &&
        "nextWindowId" in e &&
        typeof e.nextWindowId === "string"
      )
        offer(e.nextWindowId);
      fail(e instanceof Error ? e.message : String(e));
    } finally {
      lock(false);
      guard.current = false;
    }
  }
  if (!me) return null;
  const title =
    route === "orders"
      ? "Track order"
      : links.find(([p]) => p.split("/")[0] === route)?.[1];
  return (
    <Context.Provider value={{ act, me, revision, id }}>
      <div className="campus-ordering">
        <div className={route === "ops" ? "operations" : "student"}>
          <aside>
            <div className="brand">
              <GraduationCap />
              Swiggy<span>Campus</span>
              {route !== "ops" && (
                <a href="/ops/runs">
                  <Truck />
                  Rider runs
                </a>
              )}
            </div>
            <nav>
              {links
                .slice(0, route === "ops" ? 6 : 5)
                .map(([p, label, I], i) => (
                  <a
                    key={p}
                    className={
                      p.split("/")[0] ===
                      (route === "orders" ? "checkout" : route)
                        ? "active"
                        : ""
                    }
                    href={
                      "/" +
                      (p === "drop/b" ? "drop/" + me.block.toLowerCase() : p)
                    }
                  >
                    <I />
                    {route === "ops"
                      ? label
                      : ["Checkout", "Pickup", "Windows", "Pool", "Squad"][i]}
                  </a>
                ))}
            </nav>
            <small>Campus logistics · Demo</small>
          </aside>
          <main>
            <header>
              <span>
                <MapPin /> TSEC <b>Block {me.block}</b>
              </span>
              <label className="profile">
                <i>{me.name[0]}</i>
                <select
                  aria-label="Demo persona"
                  value={persona}
                  onChange={(e) => {
                    localStorage.persona = e.target.value;
                    location.href =
                      route === "ops" ? "/checkout" : path + location.search;
                  }}
                >
                  {Object.entries(personaIds).map(([key, id]) => (
                    <option key={key} value={key}>
                      {people[+id].name}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            </header>
            <article>
              <div className="hero">
                <div>
                  <small>
                    <span className="dot" />{" "}
                    {route === "orders" || route === "checkout"
                      ? "DEMO ORDER"
                      : "DEMO MODE"}
                  </small>
                  <h1>{title}</h1>
                  <p>
                    {route === "checkout"
                      ? "Practice order only. No real charges."
                      : "Campus delivery & dining"}
                  </p>
                </div>
                <CampusArt />
              </div>
              {offline && (
                <p className="alert">Offline • Reconnect to refresh</p>
              )}
              {error && (
                <button
                  ref={alertRef}
                  className="alert"
                  onClick={() => {
                    fail("");
                    offer("");
                  }}
                >
                  {error} ×
                </button>
              )}
              {nextWindow && (
                <a
                  className="btn"
                  href={"/checkout?windowId=" + encodeURIComponent(nextWindow)}
                >
                  Choose next window •{" "}
                  {new Date(Number(nextWindow.split("-")[1])).toLocaleString(
                    "en-IN",
                    {
                      timeZone: "Asia/Kolkata",
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    },
                  )}
                </a>
              )}
              {persona === "admin" ? (
                <Card title="College admin">
                  Student orders are private. Choose a student persona to try
                  checkout.
                </Card>
              ) : (
                <fieldset disabled={busy}>
                  {route === "checkout" ? (
                    <Checkout />
                  ) : route === "orders" ? (
                    <Order />
                  ) : route === "drop" ? (
                    <Shelf />
                  ) : route === "windows" || route === "ops" ? (
                    <Windows ops={route === "ops"} />
                  ) : route === "pool" ? (
                    <Pools />
                  ) : (
                    <Squads />
                  )}
                </fieldset>
              )}
            </article>
          </main>
        </div>
      </div>
    </Context.Provider>
  );
}
function CampusArt() {
  return (
    <svg className="art" viewBox="0 0 400 150" aria-hidden="true">
      <circle cx="250" cy="100" r="92" fill="#ffca74" />
      <path fill="#f9ae72" d="M0 140Q140 34 400 120V150H0Z" />
      {[62, 340, 369, 92].map((x, i) => (
        <g key={x} transform={"translate(" + x + " " + (i % 2 ? 19 : 0) + ")"}>
          <ellipse
            cy="88"
            rx="19"
            ry="35"
            fill={i % 2 ? "#488474" : "#254e47"}
          />
          <path stroke="#183c36" strokeWidth="4" d="M0 140V82" />
        </g>
      ))}
      <path fill="#ef8346" d="M116 150V70H313V150" />
      <path fill="#23504b" d="M103 72L130 49H298L326 72" />
      {[128, 154, 180, 238, 264, 290].map((x) => (
        <path
          key={x}
          fill="#fff0cc"
          d={"M" + x + " 83h12v18h-12z m0 29h12v18h-12z"}
        />
      ))}
      <path fill="#fff4d9" d="M187 140V40H240V140" />
      <path
        fill="#204640"
        d="M179 41L213 12L248 41M200 140V103a14 14 0 0 1 28 0V140"
      />
      <circle
        cx="213"
        cy="62"
        r="15"
        fill="white"
        stroke="#ed6334"
        strokeWidth="4"
      />
      <path d="M213 52V62l7 4" stroke="#183c36" strokeWidth="3" fill="none" />
      <path d="M0 140H400" stroke="#254e47" strokeWidth="5" />
      <g transform="translate(16 69)">
        <circle cx="27" cy="62" r="13" fill="#183c36" />
        <circle cx="102" cy="62" r="13" fill="#183c36" />
        <path
          fill="#fa571c"
          d="M4 60Q10 31 43 35L61 53H78L88 20H98L110 57H91L83 65H52L44 60Z"
        />
        <rect y="6" width="33" height="29" rx="5" fill="#fc621c" />
        <path
          stroke="#173f3a"
          strokeWidth="10"
          fill="none"
          d="M42 34L69 37L65 53"
        />
        <circle cx="54" cy="3" r="11" fill="#a35131" />
        <path d="M39 3Q42 -20 65 -5L69 2" fill="#ff5a17" />
        <path d="M46 10L34 32H55L60 21L84 25L86 19L61 12Z" fill="#ff601d" />
      </g>
    </svg>
  );
}
function Checkout() {
  const router = useRouter();
  const { act, me } = useCampus(),
    wid = new URLSearchParams(location.search).get("windowId"),
    url = "swiggy/cart" + (wid ? "?windowId=" + encodeURIComponent(wid) : "");
  const [c, loading] = useData<Awaited<ReturnType<typeof fixtureCart>>>(url),
    [dest, set] = useState(
      me.id === personaIds.kabir ? "address" : me.block.toLowerCase(),
    ),
    [payment, pay] = useState("UPI");
  if (loading) return loading;
  const b = c.bill,
    p = c.window || dest,
    items: Item[] = c.items;
  function update(k: number, n: number, coupon = c?.coupon) {
    act(url, { qty: items.map((i, j) => (j === k ? n : i.qty)), coupon });
  }
  const latest = c.lastOrderId ? (
    <a className="btn" href={"/orders/" + c.lastOrderId}>
      Track latest order
    </a>
  ) : null;
  if (!b.subtotal)
    return (
      <Card title="Your cart is empty">
        {latest}
        <button
          onClick={() => act(url, { qty: items.map(() => 1), coupon: "" })}
        >
          Load demo cart
        </button>
      </Card>
    );
  return (
    <div className="cols">
      <div>
        <Card title="Your cart" icon={<ShoppingBag />}>
          {latest}
          {[
            ...new Set(items.filter((i) => i.qty).map((i) => i.restaurant)),
          ].map((r) => (
            <div key={r} className="restaurant">
              <h3>{r}</h3>
              {items.map((i, k) =>
                i.restaurant === r && i.qty > 0 ? (
                  <div className="item" key={i.name}>
                    <span className="veg">●</span>
                    <span>{i.name}</span>
                    <Step n={i.qty} change={(n) => update(k, n)} />
                    <strong>{rs(i.price * i.qty)}</strong>
                  </div>
                ) : null,
              )}
            </div>
          ))}
          <label className="coupon">
            <TicketPercent />
            <select
              aria-label="Coupon"
              value={c.coupon}
              onChange={(e) => update(-1, 0, e.target.value)}
            >
              <option value="">Apply coupon</option>
              {c.coupons.map((s: string) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
        </Card>
        <Card title="Delivery" icon={<Bike />}>
          {[
            ...points,
            { id: "address", name: "Deliver to my address", kind: "address" },
          ]
            .filter((x) => !wid || x.id === p)
            .map((x) => (
              <label
                className={"choice " + (p === x.id ? "selected" : "")}
                key={x.id}
              >
                <input
                  type="radio"
                  checked={p === x.id}
                  onChange={() => set(x.id)}
                />
                {x.id === "address" ? <House /> : <MapPin />}
                <span>
                  {x.name}
                  <small>
                    {x.id === "address"
                      ? "Saved address • 30 min"
                      : (c.scheduledAt ? slotLabel(c.scheduledAt) : "20 min") +
                        " • " +
                        x.kind +
                        " pickup saves rider time"}
                  </small>
                </span>
              </label>
            ))}
        </Card>
      </div>
      <div>
        <Card title="Bill details">
          <div className="bill">
            {Object.entries({
              "Item total": b.subtotal,
              "Delivery fee": b.delivery,
              [wid ? "Window fee" : "Platform fee"]: b.platform,
              Taxes: b.taxes,
              Discount: -b.discount,
              "Wallet credit": -b.credit,
            }).map(([name, n]) => (
              <Row key={name}>
                <span>{name}</span>
                <span>{rs(n as number)}</span>
              </Row>
            ))}
          </div>
          <label className="wallet">
            <Wallet />
            <span>
              Use {rs(c.walletPaise)} credit
              <small>Max 50% • Wallet unavailable</small>
            </span>
            <input type="checkbox" disabled />
          </label>
          <Row>
            <h2>To pay</h2>
            <h2>{rs(b.total)}</h2>
          </Row>
          <select
            aria-label="Payment"
            value={payment}
            onChange={(e) => pay(e.target.value)}
          >
            {c.payments.map((x: string) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            className="primary"
            onClick={() =>
              act(
                wid
                  ? "windows/" + encodeURIComponent(wid) + "/orders"
                  : "checkout",
                {
                  ...(wid ? { cartConfirmToken: c.confirmToken } : {}),
                  deliverTo: p === "address" ? "address" : "drop_point",
                  dropPointId: p,
                  windowId: wid ?? undefined,
                  paymentMethodId: payment,
                  confirmToken: c.confirmToken,
                  walletPaise: 0,
                },
                (o: CheckoutResponse) => router.push("/orders/" + o.order.id),
              )
            }
          >
            Place order <ArrowRight />
          </button>
        </Card>
      </div>
    </div>
  );
}
export function useTick() {
  const [now, set] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}
function Order() {
  const { id } = useCampus(),
    [o, l] = useData<Awaited<ReturnType<typeof fixtureTracking>>>(
      "swiggy/orders/" + id + "/track",
      10000,
    );
  if (l) return l;
  const steps = [
    "Placed",
    "Preparing",
    "Picked up",
    o.point ? "On shelf" : "Arriving",
    o.point ? "Collected" : "Delivered",
  ];
  return (
    <div className="cols">
      <Card title={o.state}>
        {o.scheduledAt && !o.waived && !o.splitDelivery && (
          <strong>Drop window • {slotLabel(o.scheduledAt)}</strong>
        )}
        {o.splitDelivery && (
          <p>Restaurant delayed • Switched to separate delivery</p>
        )}
        <p>
          {o.eta} {o.rider && "• Rider " + o.rider}
        </p>
        {steps.map((s, k) => (
          <h3
            key={s}
            className={steps.indexOf(o.state ?? "") >= k ? "green" : "muted"}
          >
            <CircleCheck />
            {s}
          </h3>
        ))}
        {o.waived && <p>Window cancelled • Delivery fee waived</p>}
        {o.items.map((i: Item, k: number) => (
          <Row key={k}>
            {i.name} × {i.qty}
          </Row>
        ))}
        <h3>Total {rs(o.total)}</h3>
      </Card>
      {o.point && (
        <Card title={points.find((x) => x.id === o.point)?.name}>
          {o.bag?.status === "waiting" && (
            <div className="otp">{o.bag.otp}</div>
          )}
          {o.state === "Expired" ? (
            "Contact ops"
          ) : (
            <a
              className="btn"
              href={"/drop/" + o.point + "?order=" + encodeURIComponent(id)}
            >
              View pickup shelf
            </a>
          )}
        </Card>
      )}
    </div>
  );
}
function Shelf() {
  useTick();
  const { id, act, me } = useCampus(),
    url = "drop-points/" + id,
    [d, l] = useData<ReturnType<typeof shelfView>>(url + "/shelf", 3000),
    [otp, set] = useState(""),
    [msg, show] = useState("");
  if (l) return l;
  const locker = d.point.kind === "locker";
  const selected = new URLSearchParams(location.search).get("order");
  const myBags = d.bags
    .filter((x) => x.mine)
    .sort(
      (a, b) =>
        Number(b.orderRef === selected) - Number(a.orderRef === selected) ||
        b.placed - a.placed,
    );
  return (
    <div className="cols">
      <Card title={d.point.name}>
        <div className="map">
          <MapPin />
          {locker ? "Lockers" : "Pickup desk"}
        </div>
        <Row>
          {points.map((x) => (
            <a key={x.id} href={"/drop/" + x.id}>
              {x.name}
            </a>
          ))}
        </Row>
        <div className="grid">
          {Array.from({ length: Math.max(12, d.bags.length) }, (_, i) => {
            const b = d.bags[i];
            return (
              <div
                key={i}
                className={(b?.status ?? "") + (b?.mine ? " mine" : "")}
              >
                {i + 1}
                <small>{b?.mine ? "Yours" : b?.status}</small>
              </div>
            );
          })}
        </div>
      </Card>
      <Card title={me.ops ? "Staff handover" : "Your pickup"}>
        {!me.ops && !myBags.length && <p>No bags here yet.</p>}
        {myBags.map((x) => (
          <div key={x.slot}>
            {x.orderRef === selected && <h3>This order</h3>}
            {locker ? "Compartment" : "Slot"} {x.slot} •{" "}
            {x.status === "waiting" ? (
              <>
                <span>Held until {clock(x.placed + 2700000)}</span>
                <div className="otp">{x.otp}</div>
                <p>{countdown(x.placed + 2700000)} remaining</p>
              </>
            ) : x.status === "expired" ? (
              "Expired • Contact ops"
            ) : (
              x.status
            )}
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act(url + "/collect", { otp }, (r: CollectResult) => {
              show(r.attemptsLeft === 0 ? "locked" : r.result);
              set("");
            });
          }}
        >
          <input
            aria-label="Enter OTP"
            placeholder="Enter OTP"
            pattern="[0-9]{4}"
            required
            inputMode="numeric"
            maxLength={4}
            value={otp}
            onChange={(e) => set(e.target.value)}
          />
          {me.ops && (
            <div className="pad">
              {"1234567890".split("").map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => set((otp + n).slice(0, 4))}
                >
                  {n}
                </button>
              ))}
              <button type="button" onClick={() => set("")}>
                Clear
              </button>
            </div>
          )}
          <button className="primary">
            {locker ? "Open compartment" : "Collect bag"}
          </button>
        </form>
        {msg && (
          <h3 className={msg === "collected" ? "success" : "alert"}>
            {msg === "collected"
              ? "✓ Collected"
              : msg === "expired"
                ? "Expired • Contact ops"
                : msg === "locked"
                  ? "Locked for two minutes"
                  : msg.replaceAll("_", " ")}
          </h3>
        )}
      </Card>
    </div>
  );
}
function Economics({ count }: { count: number }) {
  const riderCost = Math.round(7600 / count);
  const d = {
    food: 9000,
    fee: 500,
    riderCost,
    guaranteedPayPerOrder: Math.round(15000 / count),
    contribution: 1800 + 500 - 180 - riderCost,
  };
  return (
    <p>
      Estimated contribution {rs(d.contribution)} per {rs(d.food)} meal
      <small>
        Batch cost {rs(d.riderCost)} per order • Window fee {rs(d.fee)}
      </small>
      <small>
        At guaranteed rider pay, cost is {rs(d.guaranteedPayPerOrder)} per
        order.
      </small>
    </p>
  );
}
function Windows({ ops }: { ops: boolean }) {
  useTick();
  const { me, act } = useCampus(),
    [ws, l] = useData<ReturnType<typeof windowView>[]>(
      "windows?tomorrow=1",
      3000,
    ),
    [board, err] = useData<{
      runs: ReturnType<typeof runView>[];
      credits: number;
    }>(ops ? "rider-runs" : "", 1500);
  if (l) return l;
  return (
    <>
      {ops &&
        (err || (
          <>
            <h3>Rider runs • {board.credits} late credit events</h3>
            {board.runs.map((r) => {
              const url = "rider-runs/" + r.id + "/advance";
              return (
                <Card key={r.id} title={r.state + " • " + r.count + " bags"}>
                  <p>
                    {rs(r.pay)} guaranteed • {rs(r.hourly)}/hr • {r.duration}{" "}
                    min
                  </p>
                  <small>
                    Block {r.point.toUpperCase()} • {slotLabel(r.due)}
                  </small>
                  {r.tickets.map((t, i: number) => (
                    <p key={i}>
                      {r.index === i && r.state === "pickup" ? "→ " : ""}
                      {t.restaurant} •{" "}
                      {t.items.map(([name, n]) => name + " × " + n).join(", ")}
                    </p>
                  ))}
                  {r.state !== "dropped" &&
                    r.state !== "cancelled" &&
                    !r.auto && (
                      <div className="actions">
                        <button
                          onClick={() =>
                            act(url, { expected: r.state, index: r.index })
                          }
                        >
                          Advance
                        </button>
                        <button onClick={() => act(url + "?auto=1")}>
                          Auto • 20 sec
                        </button>
                        {r.state === "pickup" && (
                          <button
                            onClick={() =>
                              act(url, {
                                expected: r.state,
                                index: r.index,
                                ready: false,
                              })
                            }
                          >
                            Not ready
                          </button>
                        )}
                        {r.state === "enroute" && (
                          <button
                            onClick={() =>
                              act(url, { expected: r.state, late: true })
                            }
                          >
                            Drop late
                          </button>
                        )}
                      </div>
                    )}
                </Card>
              );
            })}
          </>
        ))}
      <div className="cards">
        {ws
          .filter((w) => ops || w.point === me.block.toLowerCase())
          .map((w) => (
            <Card
              key={w.id}
              title={
                new Date(w.due).toLocaleDateString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "numeric",
                  month: "short",
                }) +
                " • " +
                clock(w.due) +
                " • Block " +
                w.point.toUpperCase()
              }
            >
              <p>
                {w.status === "open"
                  ? "Closes at " + clock(w.cutoff) + " • " + countdown(w.cutoff)
                  : w.status}
              </p>
              <Progress value={w.count} max={8} />
              <Row>
                {w.count} / 8 joined <b>₹5 instead of ₹17.58</b>
              </Row>
              {w.runId && w.status !== "cancelled" && (
                <Economics count={w.count} />
              )}
              {w.status === "open" &&
                (ops ? (
                  <div className="actions">
                    {w.count < 12 && (
                      <button
                        data-testid={"fill-" + w.id}
                        onClick={() =>
                          act("windows/" + w.id + "/close", { demoBatch: true })
                        }
                      >
                        {w.count
                          ? "Fill to 12 and close"
                          : "Close with 12 demo bags"}
                      </button>
                    )}
                    <button onClick={() => act("windows/" + w.id + "/close")}>
                      Close window now
                    </button>
                  </div>
                ) : (
                  <a className="btn" href={"/checkout?windowId=" + w.id}>
                    Order into this window
                  </a>
                ))}
            </Card>
          ))}
      </div>
    </>
  );
}
