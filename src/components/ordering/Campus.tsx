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
  GraduationCap,
  ChevronDown,
  Wallet,
  TicketPercent,
  CircleCheck,
  ArrowRight,
  Bike,
  Minus,
  Plus,
  House,
} from "lucide-react";
import {
  people,
  personaIds,
  personaKey,
  points,
  money as rs,
  terminal,
  Item,
} from "@/lib/logistics/demo";
import { api } from "./client";
import type { CheckoutResponse } from "@/contracts/logistics";
import type { fixtureCart, fixtureTracking } from "@/lib/logistics/fixtures";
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
  async function act<T>(url: string, body = {}, next?: (v: T) => void) {
    if (guard.current) return;
    guard.current = true;
    lock(true);
    fail("");
    try {
      const v = await api(url, body);
      next?.(v as T);
      refresh((n) => n + 1);
    } catch (e) {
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
            </div>
            <nav>
              {links
                .map(([p, label, I]) => (
                  <a
                    key={p}
                    className={
                      p.split("/")[0] ===
                      (route === "orders" ? "checkout" : route)
                        ? "active"
                        : ""
                    }
                    href={"/" + p}
                  >
                    <I />
                    {label}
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
                  }}
                >
                  {error} ×
                </button>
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
                  ) : (
                    <Order />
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
    url = "swiggy/cart";
  const [c, loading] = useData<Awaited<ReturnType<typeof fixtureCart>>>(url),
    [dest, set] = useState(
      me.id === personaIds.kabir ? "address" : me.block.toLowerCase(),
    ),
    [payment, pay] = useState("UPI");
  if (loading) return loading;
  const b = c.bill,
    p = dest,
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
                      : "20 min" +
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
              "Platform fee": b.platform,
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
                "checkout",
                {
                  deliverTo: p === "address" ? "address" : "drop_point",
                  dropPointId: p,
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
          {o.state === "Expired" && "Contact ops"}
        </Card>
      )}
    </div>
  );
}
