import type { Order } from "@/contracts/swiggy";
import { formatINR } from "@/lib/client/format";

/** Until Shreyas's /orders/[id] page exists (PRD 5.5), the order is confirmed here. */
export function OrderCard({ order, again = "Start a new order", onAgain }: { order: Order; again?: string; onAgain: () => void }) {
  return (
    <section aria-label="Order placed" role="status" className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#1E1E1E]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[20px] font-extrabold">Order placed</h2>
        {order.isDemo && <span className="rounded-full bg-[#FFC043]/30 px-3 py-1 text-[14px] font-semibold text-[#6B4A00] dark:text-[#FFD98A]">Demo order</span>}
      </div>
      <p className="mt-2 text-[15px] leading-relaxed">
        {order.etaMinutes !== null && `Arriving in about ${order.etaMinutes} min. `}
        {order.isDemo && "No real order was sent to Swiggy and nothing was charged."}
      </p>
      <ul className="mt-3 text-[15px]">
        {order.items.map((i) => (
          <li key={i.itemId}>{i.quantity} × {i.name}</li>
        ))}
      </ul>
      <p className="mt-2 font-semibold">Total {formatINR(order.totalPaise)}</p>
      <button type="button" onClick={onAgain} className="mt-4 min-h-11 rounded-2xl border border-black/15 px-5 font-semibold dark:border-white/20">
        {again}
      </button>
    </section>
  );
}
