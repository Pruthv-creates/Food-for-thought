import { useState } from "react";
import {
  money as rs,
  clock,
  people,
  Item,
  slotLabel,
} from "@/lib/logistics/demo";
import {
  Card,
  Row,
  Step,
  Progress,
  useCampus,
  useData,
  useTick,
  countdown,
} from "./Campus";
import type { poolView, squadView } from "@/lib/logistics/present";
import type { fixtureDining } from "@/lib/logistics/fixtures";
import Link from "next/link";
import { useRouter } from "next/navigation";
type PoolView = ReturnType<typeof poolView>;
function Summary({ p }: { p: PoolView }) {
  const now = useTick();
  const target = p.eligible < 50000 ? 50000 : 100000;
  return (
    <>
      <Row>
        <span className="avatars">
          {p.shares.map((s) => (
            <i key={s.alias}>{s.alias[0]}</i>
          ))}
        </span>
        <strong className={p.expires - now < 120000 ? "pink" : ""}>
          {p.status === "open" ? countdown(p.expires) : p.status}
        </strong>
      </Row>
      <Row>
        Total {rs(p.total)} <b>{p.rate}% off</b>
      </Row>
      <Progress max={target} value={p.eligible} />
      <small>
        {p.eligible >= target
          ? "Top tier reached"
          : rs(target - p.eligible) +
            " in verified orders to " +
            (target === 50000 ? 5 : 10) +
            "% off"}
      </small>
    </>
  );
}
export function Pools() {
  const now = useTick();
  const router = useRouter();
  const { id, act } = useCampus(),
    url = id ? "pools/" + id : "pools",
    [p, l] = useData<PoolView | { menu: Item[]; pools: PoolView[] }>(
      id ? url : "pools/nearby",
      3000,
    );
  const [restaurant, set] = useState(""),
    [qty, change] = useState([1, 0]),
    [fail, toggle] = useState(false),
    [mute, silence] = useState(localStorage.mute === "true");
  if (l) return l;
  const menu: Item[] = p.menu,
    r =
      ("restaurant" in p ? p.restaurant : null) ||
      restaurant ||
      menu[0].restaurant;
  const form = (
    <Card title={id ? "Join this pool" : "Start a pool"}>
      {!id && (
        <select
          value={r}
          onChange={(e) => {
            set(e.target.value);
            change([1, 0]);
          }}
        >
          {[...new Set(menu.map((i) => i.restaurant))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      )}
      {menu
        .filter((i) => i.restaurant === r)
        .map((i, k) => (
          <Row key={k}>
            {i.name} • {rs(i.price)}
            <Step
              n={qty[k]}
              change={(n) => change(qty.map((v, j) => (j === k ? n : v)))}
            />
          </Row>
        ))}
      {id && (
        <label>
          <input
            type="checkbox"
            checked={fail}
            onChange={() => toggle(!fail)}
          />
          Simulate payment failure
        </label>
      )}
      <button
        className="primary"
        onClick={() =>
          act(
            id ? url + "/join" : url,
            {
              restaurantId: r,
              items: menu
                .filter((i) => i.restaurant === r)
                .map((i, k) => ({ itemId: i.name, quantity: qty[k] }))
                .filter((i) => i.quantity > 0),
              paymentMethodId: "UPI",
              fail,
            },
            (v: { id: string }) => router.push("/pool/" + v.id),
          )
        }
      >
        {id ? "Pay & join" : "Start 15-minute pool"}
      </button>
    </Card>
  );
  if ("pools" in p)
    return (
      <div className="cols">
        <div>
          <h2>Pools near you</h2>
          {!p.pools.length && <p>No pools yet in this block.</p>}
          {p.pools.map((x) => (
            <Card
              key={x.id}
              title={<a href={"/pool/" + x.id}>{x.restaurant} →</a>}
            >
              <Summary p={x} />
            </Card>
          ))}
        </div>
        {form}
      </div>
    );
  return (
    <div className="cols">
      <Card title={r}>
        <Summary p={p} />
        {p.shares.map((s) => (
          <Row key={s.alias}>
            {s.alias}
            <span>
              {rs(s.total)} • saves {rs(s.savings)}
            </span>
          </Row>
        ))}
        <label>
          <input
            type="checkbox"
            checked={mute}
            onChange={() => {
              localStorage.mute = String(!mute);
              silence(!mute);
            }}
          />
          Mute alerts
        </label>
        {!mute && p.status === "open" && p.expires - now < 120000 && (
          <p className="pink">Pool closing soon</p>
        )}
      </Card>
      {p.items ? (
        <Card title="My items">
          {p.items.map((i: Item) => (
            <p key={i.name}>
              {i.name} × {i.qty}
            </p>
          ))}
          <div className="actions">
            {p.status === "open" && (
              <>
                <button
                  onClick={() =>
                    act(url + "/leave", {}, () => router.push("/pool"))
                  }
                >
                  Leave
                </button>
                {p.host && (
                  <button onClick={() => act(url + "/close")}>
                    Close pool
                  </button>
                )}
              </>
            )}
            {p.status === "solo_offer" && p.host && (
              <>
                <button onClick={() => act(url + "/close", { solo: "order" })}>
                  Solo • ₹17.58 fee
                </button>
                <button onClick={() => act(url + "/close", { solo: "cancel" })}>
                  Cancel free
                </button>
              </>
            )}
            {p.status === "placed" && (
              <a href={"/drop/" + p.point}>Collect bag →</a>
            )}
          </div>
        </Card>
      ) : p.status === "open" ? (
        form
      ) : null}
    </div>
  );
}
function NewSquad() {
  const router = useRouter();
  const { act } = useCampus(),
    [d, l] = useData<Awaited<ReturnType<typeof fixtureDining>>>(
      "swiggy/dineout/restaurants",
    );
  const [r, set] = useState(
      new URLSearchParams(location.search).get("restaurant"),
    ),
    [date, pick] = useState(""),
    [slot, time] = useState(0),
    [occasion, select] = useState("Post-exam");
  const restaurant = r ?? d?.restaurants[0] ?? "",
    day = date || d?.date;
  const [slots, err] = useData<number[]>(
    d?.restaurants.includes(restaurant) && day
      ? "swiggy/dineout/restaurants/" +
          encodeURIComponent(restaurant) +
          "/slots?date=" +
          day
      : "",
  );
  if (l) return l;
  if (!d.restaurants.length)
    return (
      <Card title="Dineout unavailable">
        <Link href="/pool">Try group delivery with split fees</Link>
      </Card>
    );
  return (
    <>
      {!new URLSearchParams(location.search).has("restaurant") &&
        d.recent.length > 0 && (
          <Card title="Your squads">
            {d.recent.map((x) => (
              <Link className="squad-link" key={x.id} href={"/squad/" + x.id}>
                <span>
                  {x.restaurant}
                  <small>{slotLabel(x.slot)}</small>
                </span>
                <strong>{x.status} →</strong>
              </Link>
            ))}
          </Card>
        )}
      <Card title="Plan a meal">
        <input
          list="places"
          aria-label="Restaurant"
          value={restaurant}
          onChange={(e) => {
            set(e.target.value);
            time(0);
          }}
        />
        <datalist id="places">
          {d.restaurants.map((n: string) => (
            <option key={n}>{n}</option>
          ))}
        </datalist>
        <input
          type="date"
          aria-label="Date"
          value={day}
          onChange={(e) => {
            pick(e.target.value);
            time(0);
          }}
        />
        {!d.restaurants.includes(restaurant) ? (
          <p>Choose a restaurant from the list</p>
        ) : (
          err || (
            <div className="actions">
              {slots.length
                ? slots.map((t: number) => (
                    <button
                      key={t}
                      className={t === slot ? "on" : ""}
                      onClick={() => time(t)}
                    >
                      {clock(t)}
                    </button>
                  ))
                : "No slots available"}
            </div>
          )
        )}
        <div className="actions">
          {["Post-exam", "Birthday", "Society"].map((a) => (
            <button
              key={a}
              className={occasion === a ? "on" : ""}
              onClick={() => select(a)}
            >
              {a}
            </button>
          ))}
        </div>
        <button
          disabled={!slot || !slots?.includes(slot)}
          onClick={() =>
            act(
              "squads",
              {
                dineoutRestaurantId: restaurant,
                slotId: String(slot),
                occasion: occasion.toLowerCase().replace("-", "_"),
              },
              (v: { id: string }) => router.push("/squad/" + v.id),
            )
          }
        >
          Create squad
        </button>
      </Card>
    </>
  );
}
export function Squads() {
  return useCampus().id === "new" ? <NewSquad /> : <Squad />;
}
function Squad() {
  const { id, act, me } = useCampus(),
    url = "squads/" + id,
    [s, l] = useData<ReturnType<typeof squadView>>(url, 3000);
  const [absent, skip] = useState<string[]>([]),
    [mode, set] = useState("equal"),
    [invite, setInvite] = useState<"idle" | "copied" | "manual">("idle");
  if (l) return l;
  const { settlement } = s;
  const host = me.id === s.host,
    ids: string[] = s.arrived.length ? s.arrived : s.memberIds;
  const count = ids.filter((i) => people[+i].verified).length,
    next = [4, 6, 10].find((n) => n > count);
  function send(action: string, b = {}) {
    act(url + "/" + action, b);
  }
  return (
    <div className="cols">
      <Card title={s.restaurant + " • " + s.status}>
        <p>
          {s.occasion === "post_exam" ? "Post-exam" : s.occasion} •{" "}
          {new Date(s.slot).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })}
        </p>
        <h2>{s.rate}% off</h2>
        <small>
          4+ guests {10 + s.peakBonus}% • 6+ {15 + s.peakBonus}% • 10+{" "}
          {20 + s.peakBonus}%
        </small>
        {s.status === "forming" && next && (
          <p>
            {next - count} more verified friends →{" "}
            {(next === 4 ? 10 : next === 6 ? 15 : 20) + s.peakBonus}% off
          </p>
        )}
        {s.memberIds.map((i: string) => (
          <Row key={i}>
            {people[+i].name}
            {s.status === "booked" && host ? (
              <label>
                <input
                  type="checkbox"
                  checked={!absent.includes(i)}
                  onChange={(e) =>
                    skip(
                      e.target.checked
                        ? absent.filter((x) => x !== i)
                        : [...absent, i],
                    )
                  }
                />
                Present
              </label>
            ) : ids.includes(i) ? (
              ""
            ) : (
              "No-show"
            )}
          </Row>
        ))}
        {s.status === "forming" ? (
          <p>Deposit at booking • {rs(s.depositPerHeadPaise)} per guest</p>
        ) : (
          <div className="squad-totals">
            <Row>
              <span>Deposits collected</span>
              <b>{rs(settlement.captured)}</b>
            </Row>
            {s.arrived.length > 0 && (
              <Row>
                <span>Checked in</span>
                <b>
                  {s.arrived.length} of {s.memberIds.length}
                </b>
              </Row>
            )}
            {settlement.retained > 0 && (
              <Row>
                <span>
                  {s.status === "cancelled"
                    ? "Late cancellation"
                    : "No-show deposits"}{" "}
                  kept
                </span>
                <b>{rs(settlement.retained)}</b>
              </Row>
            )}
            {settlement.refunded > 0 && (
              <Row>
                <span>Deposit refund • demo</span>
                <b>{rs(settlement.refunded)}</b>
              </Row>
            )}
          </div>
        )}
        <div className="actions">
          {s.status === "forming" && (
            <>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.href);
                    setInvite("copied");
                  } catch {
                    setInvite("manual");
                  }
                }}
              >
                {invite === "copied" ? "Copied" : "Copy invite link"}
              </button>
              {invite === "manual" && (
                <input
                  aria-label="Invite link"
                  readOnly
                  onFocus={(e) => e.target.select()}
                  value={location.href}
                />
              )}
            </>
          )}
          {s.status === "forming" &&
            (host ? (
              <>
                <button
                  onClick={() => send("join", { demo: true })}
                  disabled={ids.length >= 10}
                >
                  {ids.length < 6 ? "Fill demo squad" : "Expand to 10"}
                </button>
                <button onClick={() => send("book")}>Book • ₹100 each</button>
              </>
            ) : (
              !ids.includes(me.id) && (
                <button onClick={() => send("join")}>Join</button>
              )
            ))}
          {s.status === "booked" && host && (
            <>
              <button
                disabled={ids.every((i) => absent.includes(i))}
                onClick={() =>
                  send("arrive", {
                    userIds: ids.filter((i) => !absent.includes(i)),
                  })
                }
              >
                We&apos;ve arrived
              </button>
              <button onClick={() => send("book", { cancel: "host" })}>
                Cancel booking
              </button>
              <button onClick={() => send("book", { cancel: "restaurant" })}>
                Restaurant cancels
              </button>
            </>
          )}
          {s.alternatives && (
            <p>The restaurant cancelled. Choose another table.</p>
          )}
          {s.alternatives?.map((a: string) => (
            <a key={a} href={"/squad/new?restaurant=" + encodeURIComponent(a)}>
              {a}
            </a>
          ))}
        </div>
      </Card>
      {s.status !== "cancelled" && (
        <Card title={s.status === "settled" ? "Bill settled" : "Split bill"}>
          {s.status === "seated" && host ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const lines = ids
                  .flatMap((i) =>
                    ["Food & soft drinks", "Alcohol"].map((name) => ({
                      name,
                      userId: i,
                      alcohol: name === "Alcohol",
                      pricePaise: Math.round(Number(f.get(i + name)) * 100),
                    })),
                  )
                  .filter((x) => x.pricePaise > 0);
                send("bill", {
                  splitMode: mode === "item" ? "by_item" : "equal",
                  lines,
                });
              }}
            >
              <select
                aria-label="Split mode"
                value={mode}
                onChange={(e) => set(e.target.value)}
              >
                <option value="equal">Equal split</option>
                <option value="item">By item</option>
              </select>
              <p>Food & soft drinks / alcohol (₹)</p>
              {ids.map((i) => (
                <Row key={i}>
                  {people[+i].name}
                  {["Food & soft drinks", "Alcohol"].map((name) => (
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      aria-label={people[+i].name + name}
                      name={i + name}
                      key={name}
                      defaultValue={name === "Alcohol" ? 0 : 400}
                    />
                  ))}
                </Row>
              ))}
              <button>Calculate shares</button>
            </form>
          ) : !s.shares.length ? (
            <p>
              {s.status === "seated"
                ? "Waiting for the host to enter the bill."
                : "Available after check-in"}
            </p>
          ) : (
            <>
              <div className="squad-totals">
                <Row>
                  <span>Food & soft drinks</span>
                  <b>{rs((s.billPaise ?? 0) - s.alcoholPaise)}</b>
                </Row>
                {s.alcoholPaise > 0 && (
                  <Row>
                    <span>Alcohol • full price</span>
                    <b>{rs(s.alcoholPaise)}</b>
                  </Row>
                )}
                <Row>
                  <span>Food discount ({s.rate}%)</span>
                  <b>{rs(-s.discount)}</b>
                </Row>
                <Row>
                  <span>Deposits applied</span>
                  <b>{rs(-settlement.applied)}</b>
                </Row>
                <Row>
                  <span>Paid after deposits</span>
                  <b>{rs(settlement.paid)}</b>
                </Row>
                <Row>
                  <strong>Remaining</strong>
                  <strong>{rs(settlement.remaining)}</strong>
                </Row>
              </div>
              <h3>
                {s.splitMode === "by_item" ? "By item" : "Equal split"} •{" "}
                {s.shares.filter((x) => !x.paid).length} pending
              </h3>
              {s.shares.map((x) => (
                <Row key={x.id}>
                  <span>
                    {people[+x.id].name}
                    <small>{rs(x.due)}</small>
                  </span>
                  {x.paid ? (
                    x.refund ? (
                      "Refund " + rs(x.refund)
                    ) : s.requests.some((r) => r.from === x.id) ? (
                      "Covered by host"
                    ) : x.due ? (
                      "Paid"
                    ) : (
                      "Deposit covered"
                    )
                  ) : host || x.id === me.id ? (
                    <button
                      onClick={() =>
                        send("pay-share", {
                          member: x.id,
                          paymentMethodId: "UPI",
                        })
                      }
                    >
                      {x.id === me.id ? "Pay" : "Cover"}
                    </button>
                  ) : (
                    "Pending"
                  )}
                </Row>
              ))}
              {s.requests.length > 0 && (
                <details className="squad-requests">
                  <summary>Payment requests ({s.requests.length})</summary>
                  <small>
                    The host covered these amounts. No requests were sent.
                  </small>
                  {s.requests.map((r) => (
                    <Row key={r.from}>
                      <span>{people[+r.from].name}</span>
                      <b>{rs(r.amount)}</b>
                    </Row>
                  ))}
                </details>
              )}
              <small>Demo payments • Wallet unavailable</small>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
