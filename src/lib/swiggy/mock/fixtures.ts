/**
 * Loads and validates fixtures/swiggy/*.json (mock data) once per process.
 * Static imports keep the JSON inside the server bundle (works on Vercel without file tracing).
 */
import { z } from "zod";
import { Persona } from "@/contracts/common";
import { DineoutRestaurant, InstamartProduct, MenuItem, PaymentOption, Restaurant } from "@/contracts/swiggy";
import restaurantsJson from "../../../../fixtures/swiggy/restaurants.json";
import couponsJson from "../../../../fixtures/swiggy/coupons.json";
import paymentsJson from "../../../../fixtures/swiggy/payment-options.json";
import dineoutJson from "../../../../fixtures/swiggy/dineout.json";
import instamartJson from "../../../../fixtures/swiggy/instamart.json";
import historyJson from "../../../../fixtures/swiggy/order-history.json";
import m01 from "../../../../fixtures/swiggy/menus/r_annapurna.json";
import m02 from "../../../../fixtures/swiggy/menus/r_nawabi.json";
import m03 from "../../../../fixtures/swiggy/menus/r_momo_mountain.json";
import m04 from "../../../../fixtures/swiggy/menus/r_udupi_tiffins.json";
import m05 from "../../../../fixtures/swiggy/menus/r_protein_bowl_lab.json";
import m06 from "../../../../fixtures/swiggy/menus/r_green_fork.json";
import m07 from "../../../../fixtures/swiggy/menus/r_mahavir_rasoi.json";
import m08 from "../../../../fixtures/swiggy/menus/r_chai_chapter.json";
import m09 from "../../../../fixtures/swiggy/menus/r_ninety_nine_box.json";
import m10 from "../../../../fixtures/swiggy/menus/r_amritsari_dhaba.json";
import m11 from "../../../../fixtures/swiggy/menus/r_wok_street.json";
import m12 from "../../../../fixtures/swiggy/menus/r_slice_theory.json";
import m13 from "../../../../fixtures/swiggy/menus/r_kathi_junction.json";
import m14 from "../../../../fixtures/swiggy/menus/r_egg_station.json";

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** Fixture shapes = contract shapes + the extra fields the mock needs. */
export const RestaurantFixture = Restaurant.omit({ distanceKm: true }).extend({
  lat: z.number(),
  lng: z.number(),
  deliveryFeePaise: z.number().int().min(0),
});
export type RestaurantFixture = z.infer<typeof RestaurantFixture>;

export const MenuItemFixture = MenuItem.extend({ prepMinutes: z.number().int().min(1) });
export type MenuItemFixture = z.infer<typeof MenuItemFixture>;

export const MenuFixture = z.object({
  restaurantId: z.string(),
  categories: z.array(z.object({ name: z.string(), items: z.array(MenuItemFixture).min(1) })).min(1),
});

export const CouponFixture = z.object({
  code: z.string().regex(/^[A-Z0-9]+$/),
  title: z.string(),
  description: z.string().nullable(),
  kind: z.enum(["flat", "percent"]),
  value: z.number().int().positive(),
  maxDiscountPaise: z.number().int().nullable(),
  minOrderPaise: z.number().int().min(0),
  newUsersOnly: z.boolean(),
});
export type CouponFixture = z.infer<typeof CouponFixture>;

export const DineoutFixture = DineoutRestaurant.omit({ distanceKm: true }).extend({
  lat: z.number(),
  lng: z.number(),
  maxGuests: z.number().int().min(1),
  slotTimes: z.array(HHMM).min(1),
});
export type DineoutFixture = z.infer<typeof DineoutFixture>;

export const HistoryFixture = z.object({
  id: z.string(),
  persona: Persona,
  daysAgo: z.number().int().min(1).max(365),
  time: HHMM,
  items: z.array(z.object({ itemId: z.string(), restaurantId: z.string(), quantity: z.number().int().min(1) })).min(1),
});
export type HistoryFixture = z.infer<typeof HistoryFixture>;

export const rawFixtures = {
  restaurants: restaurantsJson,
  coupons: couponsJson,
  payments: paymentsJson,
  dineout: dineoutJson,
  instamart: instamartJson,
  history: historyJson,
  menus: [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12, m13, m14],
};

function load() {
  const restaurants = z.object({ restaurants: z.array(RestaurantFixture).length(14) }).parse(rawFixtures.restaurants).restaurants;
  const menus = new Map<string, z.infer<typeof MenuFixture>>();
  for (const raw of rawFixtures.menus) {
    const menu = MenuFixture.parse(raw);
    if (!restaurants.some((r) => r.id === menu.restaurantId)) throw new Error(`Menu for unknown restaurant ${menu.restaurantId}`);
    menus.set(menu.restaurantId, menu);
  }
  const items = new Map<string, MenuItemFixture>();
  for (const menu of menus.values())
    for (const c of menu.categories)
      for (const i of c.items) {
        if (i.restaurantId !== menu.restaurantId) throw new Error(`Item ${i.id} is in the wrong menu`);
        items.set(i.id, i);
      }
  const history = z.object({ orders: z.array(HistoryFixture) }).parse(rawFixtures.history).orders;
  for (const h of history)
    for (const i of h.items)
      if (items.get(i.itemId)?.restaurantId !== i.restaurantId) throw new Error(`History ${h.id} names unknown item ${i.itemId}`);
  return {
    restaurants,
    menus,
    items,
    coupons: z.object({ coupons: z.array(CouponFixture) }).parse(rawFixtures.coupons).coupons,
    payments: z.object({ paymentOptions: z.array(PaymentOption) }).parse(rawFixtures.payments).paymentOptions,
    dineout: z.object({ restaurants: z.array(DineoutFixture) }).parse(rawFixtures.dineout).restaurants,
    instamart: z.object({ products: z.array(InstamartProduct) }).parse(rawFixtures.instamart).products,
    history,
  };
}

let cached: ReturnType<typeof load> | undefined;
export function fixtures() {
  return (cached ??= load());
}

/** Great-circle distance in km, rounded to 0.1. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 10) / 10;
}

export const campus = () => ({
  lat: Number(process.env.CAMPUS_LAT ?? 19.0646) || 19.0646,
  lng: Number(process.env.CAMPUS_LNG ?? 72.8355) || 72.8355,
});
