/**
 * Ordering and campus logistics: checkout, drop-points, windows, riders, pools, squads.
 * Owner: Shreyas (D2). Changes need a DECISIONS.md entry.
 */
import { z } from "zod";
import { IsoDateTime, Paise } from "./common";
import { CartItem, Order } from "./swiggy";

export const DropPoint = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["shelf", "locker"]),
  lat: z.number(),
  lng: z.number(),
  capacity: z.number().int(),
  staffed: z.boolean(),
});
export type DropPoint = z.infer<typeof DropPoint>;

export const ShelfBag = z.object({
  id: z.string(),
  dropPointId: z.string(),
  orderRef: z.string(),
  userId: z.string(),
  /** Only returned to the bag's owner and to ops. */
  otp: z.string().regex(/^\d{4}$/).nullable(),
  compartment: z.string().nullable(),
  status: z.enum(["waiting", "collected", "expired"]),
  placedAt: IsoDateTime,
  holdUntil: IsoDateTime,
  collectedAt: IsoDateTime.nullable(),
});
export type ShelfBag = z.infer<typeof ShelfBag>;

export const CollectRequest = z.object({ otp: z.string().regex(/^\d{4}$/) });
export const CollectResult = z.object({
  result: z.enum(["collected", "wrong_otp", "expired", "not_yours", "locked"]),
  attemptsLeft: z.number().int().nullable(),
  bag: ShelfBag.nullable(),
});
export type CollectResult = z.infer<typeof CollectResult>;

export const WindowStatus = z.enum(["open", "closed", "cancelled", "dispatched", "delivered"]);
export const DropWindow = z.object({
  id: z.string(),
  dropPointId: z.string(),
  label: z.string(), // "1 PM lunch"
  slotAt: IsoDateTime,
  cutoffAt: IsoDateTime,
  status: WindowStatus,
  minOrders: z.number().int(),
  ordersJoined: z.number().int(),
  windowFeePaise: Paise,
});
export type DropWindow = z.infer<typeof DropWindow>;

export const JoinWindowRequest = z.object({ cartConfirmToken: z.string() });
export const CloseWindowResult = z.object({
  window: DropWindow,
  outcome: z.enum(["dispatched", "cancelled_below_minimum"]),
  riderRunId: z.string().nullable(),
  tickets: z.array(z.object({ restaurantId: z.string(), lines: z.array(z.object({ name: z.string(), quantity: z.number().int() })) })),
});

export const RiderRunStatus = z.enum(["offered", "accepted", "pickup", "enroute", "dropped", "cancelled"]);
export const RiderRun = z.object({
  id: z.string(),
  windowId: z.string().nullable(),
  riderName: z.string(),
  status: RiderRunStatus,
  ordersCount: z.number().int(),
  guaranteedPayPaise: Paise,
  startedAt: IsoDateTime.nullable(),
  droppedAt: IsoDateTime.nullable(),
  earningsPerHourPaise: Paise.nullable(),
});
export type RiderRun = z.infer<typeof RiderRun>;

export const PoolStatus = z.enum(["open", "solo_offer", "locked", "placed", "cancelled"]);
export const PoolMember = z.object({
  userId: z.string(),
  alias: z.string(), // "Riya R., Block B" — never phone or room numbers
  items: z.array(CartItem),
  amountPaise: Paise,
  paid: z.boolean(),
  isHost: z.boolean(),
  countsTowardTier: z.boolean(),
});
export const Pool = z.object({
  id: z.string(),
  hostId: z.string(),
  hostelId: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  expiresAt: IsoDateTime,
  status: PoolStatus,
  members: z.array(PoolMember),
  totalPaise: Paise,
  tierDiscountPct: z.number(),
  nextTierAtPaise: Paise.nullable(),
  deliveryFeePerMemberPaise: Paise,
});
export type Pool = z.infer<typeof Pool>;

export const OpenPoolRequest = z.object({ restaurantId: z.string() });
export const JoinPoolRequest = z.object({
  items: z.array(z.object({ itemId: z.string(), quantity: z.number().int().min(1) })).min(1),
  paymentMethodId: z.string(),
});

export const SquadStatus = z.enum(["forming", "booked", "seated", "billed", "settled", "cancelled"]);
export const SquadMember = z.object({
  userId: z.string(),
  name: z.string(),
  isStudent: z.boolean(),
  arrived: z.boolean(),
  sharePaise: Paise.nullable(),
  paid: z.boolean(),
});
export const Squad = z.object({
  id: z.string(),
  hostId: z.string(),
  dineoutRestaurantId: z.string(),
  restaurantName: z.string(),
  slotAt: IsoDateTime,
  occasion: z.enum(["post_exam", "birthday", "society", "other"]),
  status: SquadStatus,
  members: z.array(SquadMember),
  depositPerHeadPaise: Paise,
  discountPct: z.number(),
  billPaise: Paise.nullable(),
  splitMode: z.enum(["equal", "by_item"]),
});
export type Squad = z.infer<typeof Squad>;

export const CreateSquadRequest = z.object({
  dineoutRestaurantId: z.string(),
  slotId: z.string(),
  occasion: Squad.shape.occasion,
});
export const SquadBillRequest = z.object({
  lines: z.array(z.object({ name: z.string(), pricePaise: Paise, alcohol: z.boolean().default(false), userId: z.string().optional() })),
  splitMode: z.enum(["equal", "by_item"]),
});
export const PayShareRequest = z.object({ walletPaise: Paise.min(0).default(0), paymentMethodId: z.string() });

export const CheckoutRequest = z.object({
  deliverTo: z.enum(["drop_point", "address"]),
  dropPointId: z.string().optional(),
  windowId: z.string().optional(),
  poolId: z.string().optional(),
  paymentMethodId: z.string(),
  confirmToken: z.string().min(8),
  walletPaise: Paise.min(0).default(0),
});
export type CheckoutRequest = z.infer<typeof CheckoutRequest>;

export const CheckoutResponse = z.object({
  order: Order,
  walletAppliedPaise: Paise,
  shelfBag: ShelfBag.nullable(),
});
export type CheckoutResponse = z.infer<typeof CheckoutResponse>;
