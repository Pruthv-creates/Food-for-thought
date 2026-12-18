import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Diet, Persona, ResidenceType } from "../src/contracts/common";

export interface SurveyShares {
  campus: string;
  totalStudents: number;
  residenceShares: Record<ResidenceType, number>;
  dietShares: Record<Diet, number>;
  proteinGoalShare: number;
  yearShares: Record<string, number>;
}

export interface DbDropPoint {
  id: string;
  name: string;
  kind: "shelf" | "locker";
  lat: number;
  lng: number;
  capacity: number;
  staffed: boolean;
  isSynthetic: boolean;
}

export interface DbHostel {
  id: string;
  name: string;
  lat: number;
  lng: number;
  residents: number;
  dropPointId: string;
  isSynthetic: boolean;
}

export interface DbUser {
  id: string;
  name: string;
  year: number | null;
  residenceType: ResidenceType;
  diet: Diet;
  proteinGoal: boolean;
  hostelId: string | null;
  dropPointId: string | null;
  studentVerified: boolean;
  onboarded: boolean;
  personaKey: Persona | null;
  isSynthetic: boolean;
}

export interface DbKitchen {
  id: string;
  name: string;
  fssaiNumber: string | null;
  licenceTier: "basic" | "state" | null;
  status: "applied" | "audit" | "trial" | "live" | "paused";
  dailyCap: number;
  rating: number | null;
  safetyComplaints7d: number;
  isSynthetic: boolean;
}

export interface DbDish {
  id: string;
  source: "swiggy" | "kitchen";
  swiggyRestaurantId: string | null;
  swiggyItemId: string | null;
  kitchenId: string | null;
  kitchenName: string;
  name: string;
  pricePaise: number;
  originalPricePaise: number | null;
  proteinG: number | null;
  kcal: number | null;
  dietTags: Diet[];
  nutritionSource: "label" | "estimate" | "none";
  imageHint: string | null;
  distanceKm: number;
  isSynthetic: boolean;
}

export interface DbPlan {
  id: string;
  slug: string;
  name: string;
  tier: "basic" | "protein";
  slots: "lunch_dinner" | "dinner_only";
  mealsPerMonth: number;
  pricePerMealPaise: number;
  passFeePaise: number;
  isSynthetic: boolean;
}

export interface DbSubscription {
  id: string;
  userId: string;
  planId: string;
  status: "active" | "paused" | "cancelled";
  lockedPricePerMealPaise: number;
  startsOn: string;
  endsOn: string;
  pausedUntil: string | null;
  isSynthetic: boolean;
}

export interface DbPlanMeal {
  id: string;
  subscriptionId: string;
  userId: string;
  dropPointId: string | null;
  date: string;
  slot: "lunch" | "dinner";
  slotStartsAt: string;
  dishId: string | null;
  dishName: string | null;
  kitchenName: string | null;
  pricePaise: number;
  status: "planned" | "skipped" | "late_skip" | "delivered" | "missed";
  skippedAt: string | null;
  isSynthetic: boolean;
}

export interface DbWalletEntry {
  id: string;
  userId: string;
  amountPaise: number;
  kind: "skip_credit" | "late_skip_credit" | "redeem_food" | "redeem_dineout" | "boost" | "expire" | "refund";
  refId: string | null;
  idempotencyKey: string | null;
  metadata: Record<string, unknown>;
  expiresAt: string | null;
  createdAt: string;
  isSynthetic: boolean;
}

export interface DbWindow {
  id: string;
  dropPointId: string;
  label: string;
  slotAt: string;
  cutoffAt: string;
  status: "open" | "closed" | "cancelled" | "dispatched" | "delivered";
  minOrders: number;
  windowFeePaise: number;
  isSynthetic: boolean;
}

export interface DbWindowOrder {
  id: string;
  windowId: string;
  userId: string;
  restaurantId: string;
  amountPaise: number;
  status: string;
  isSynthetic: boolean;
  createdAt: string;
}

export interface DbRiderRun {
  id: string;
  windowId: string | null;
  batchRef: string;
  riderName: string;
  status: "offered" | "accepted" | "pickup" | "enroute" | "dropped" | "cancelled";
  guaranteedPayPaise: number;
  ordersCount: number;
  startedAt: string | null;
  droppedAt: string | null;
  isSynthetic: boolean;
}

export interface DbShelfBag {
  id: string;
  dropPointId: string;
  orderRef: string;
  userId: string;
  otp: string;
  compartment: string | null;
  status: "waiting" | "collected" | "expired";
  placedAt: string;
  holdUntil: string;
  collectedAt: string | null;
  isSynthetic: boolean;
}

export interface DbPool {
  id: string;
  hostId: string;
  hostelId: string;
  restaurantId: string;
  restaurantName: string;
  expiresAt: string;
  status: "open" | "solo_offer" | "locked" | "placed" | "cancelled" | "solo";
  tier: number;
  createdAt: string;
  isSynthetic: boolean;
}

export interface DbPoolMember {
  poolId: string;
  userId: string;
  alias: string;
  amountPaise: number;
  paid: boolean;
  isSynthetic: boolean;
}

export interface DbSquad {
  id: string;
  hostId: string;
  dineoutRestaurantId: string;
  restaurantName: string;
  slotAt: string;
  occasion: string;
  status: "forming" | "booked" | "seated" | "billed" | "settled" | "cancelled";
  depositPerHeadPaise: number;
  billPaise: number | null;
  discountPct: number;
  createdAt: string;
  isSynthetic: boolean;
}

export interface DbSquadMember {
  squadId: string;
  userId: string;
  isStudent: boolean;
  sharePaise: number | null;
  paid: boolean;
  arrived: boolean;
  isSynthetic: boolean;
}

export interface DbMilestone {
  id: string;
  userId: string;
  kind: string;
  title: string;
  progress: number;
  target: number;
  rewardText: string;
  unlockedAt: string | null;
  isSynthetic: boolean;
}

export interface SyntheticDataset {
  seed: number;
  anchorDate: string;
  hash: string;
  dropPoints: DbDropPoint[];
  hostels: DbHostel[];
  users: DbUser[];
  kitchens: DbKitchen[];
  dishes: DbDish[];
  plans: DbPlan[];
  subscriptions: DbSubscription[];
  planMeals: DbPlanMeal[];
  walletLedger: DbWalletEntry[];
  windows: DbWindow[];
  windowOrders: DbWindowOrder[];
  riderRuns: DbRiderRun[];
  shelfBags: DbShelfBag[];
  pools: DbPool[];
  poolMembers: DbPoolMember[];
  squads: DbSquad[];
  squadMembers: DbSquadMember[];
  milestones: DbMilestone[];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function detUuid(ns: string, index: number): string {
  const hex = crypto.createHash("sha256").update(`${ns}:${index}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function allocateCounts<K extends string>(shares: Record<K, number>, total: number): K[] {
  const entries = Object.entries(shares) as [K, number][];
  const raw = entries.map(([k, w]) => ({ k, exact: w * total, count: Math.floor(w * total) }));
  let remaining = total - raw.reduce((s, r) => s + r.count, 0);
  raw.sort((a, b) => b.exact - b.count - (a.exact - a.count));
  for (let i = 0; i < raw.length && remaining > 0; i++) {
    raw[i].count += 1;
    remaining -= 1;
  }
  const list: K[] = [];
  for (const item of raw) {
    for (let i = 0; i < item.count; i++) list.push(item.k);
  }
  return list;
}

function addDaysIso(anchorDate: string, offsetDays: number): string {
  const [y, m, d] = anchorDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

function istTimestamp(dateStr: string, hhmm: string): string {
  return `${dateStr}T${hhmm}:00+05:30`;
}

export function loadSurveyShares(sharesPath?: string): SurveyShares {
  const resolved = sharesPath ?? path.join(process.cwd(), "scripts", "survey-shares.json");
  return JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ resolved, "utf-8")) as SurveyShares;
}

export function generateSyntheticDataset(options?: {
  seed?: number;
  anchorDate?: string;
  shares?: SurveyShares;
}): SyntheticDataset {
  const seed = options?.seed ?? 20261218;
  const anchorDate = options?.anchorDate ?? "2026-12-18";
  const shares = options?.shares ?? loadSurveyShares();
  const rand = mulberry32(seed);

  // 1. Drop points (1 locker, 5 shelves) & 6 hostels/PGs around TSEC (19.0646, 72.8355)
  const dropPointSpecs: Array<{ name: string; kind: "shelf" | "locker"; lat: number; lng: number; capacity: number; staffed: boolean }> = [
    { name: "TSEC Main Gate Smart Locker", kind: "locker", lat: 19.0646, lng: 72.8355, capacity: 48, staffed: false },
    { name: "Bandra West Hostel Shelf", kind: "shelf", lat: 19.0621, lng: 72.8322, capacity: 40, staffed: true },
    { name: "Khar Road PG Shelf", kind: "shelf", lat: 19.0684, lng: 72.8374, capacity: 36, staffed: true },
    { name: "Pali Hill Student Shelf", kind: "shelf", lat: 19.0612, lng: 72.8289, capacity: 32, staffed: false },
    { name: "Linking Road Annex Shelf", kind: "shelf", lat: 19.0659, lng: 72.8369, capacity: 36, staffed: true },
    { name: "Carter Road Annex Shelf", kind: "shelf", lat: 19.0642, lng: 72.8255, capacity: 30, staffed: false },
  ];

  const dropPoints: DbDropPoint[] = dropPointSpecs.map((dp, i) => ({
    id: detUuid("drop_point", i + 1),
    name: dp.name,
    kind: dp.kind,
    lat: dp.lat,
    lng: dp.lng,
    capacity: dp.capacity,
    staffed: dp.staffed,
    isSynthetic: true,
  }));

  const hostelNames = [
    "TSEC Campus Boys & Girls Block",
    "Bandra West Scholars Residency",
    "Khar Road Student PG Hub",
    "Pali Hill Living Co-op",
    "Linking Road Study House",
    "Carter Road Coastal PG",
  ];
  const hostelResidents = [140, 110, 90, 60, 55, 45];

  const hostels: DbHostel[] = hostelNames.map((name, i) => ({
    id: detUuid("hostel", i + 1),
    name,
    lat: dropPoints[i].lat,
    lng: dropPoints[i].lng,
    residents: hostelResidents[i],
    dropPointId: dropPoints[i].id,
    isSynthetic: true,
  }));

  // 2. Users (5 stable personas + 495 synthetic students matching survey-shares.json)
  const personaUsers: DbUser[] = [
    {
      id: detUuid("persona", 1),
      name: "Riya Sharma",
      year: 2,
      residenceType: "pg_no_meals",
      diet: "veg",
      proteinGoal: true,
      hostelId: hostels[1].id,
      dropPointId: dropPoints[1].id,
      studentVerified: true,
      onboarded: true,
      personaKey: "riya",
      isSynthetic: true,
    },
    {
      id: detUuid("persona", 2),
      name: "Kabir Mehta",
      year: 3,
      residenceType: "family",
      diet: "nonveg",
      proteinGoal: false,
      hostelId: hostels[0].id,
      dropPointId: dropPoints[0].id,
      studentVerified: true,
      onboarded: true,
      personaKey: "kabir",
      isSynthetic: true,
    },
    {
      id: detUuid("persona", 3),
      name: "Meera Shah",
      year: 1,
      residenceType: "hostel_no_mess",
      diet: "jain",
      proteinGoal: false,
      hostelId: hostels[0].id,
      dropPointId: dropPoints[0].id,
      studentVerified: true,
      onboarded: true,
      personaKey: "meera",
      isSynthetic: true,
    },
    {
      id: detUuid("persona", 4),
      name: "Vikram Kulkarni (City Ops)",
      year: null,
      residenceType: "family",
      diet: "veg",
      proteinGoal: false,
      hostelId: null,
      dropPointId: null,
      studentVerified: false,
      onboarded: true,
      personaKey: "ops",
      isSynthetic: true,
    },
    {
      id: detUuid("persona", 5),
      name: "Dr. Ananya Deshmukh (Admin)",
      year: null,
      residenceType: "family",
      diet: "veg",
      proteinGoal: false,
      hostelId: null,
      dropPointId: null,
      studentVerified: false,
      onboarded: true,
      personaKey: "admin",
      isSynthetic: true,
    },
  ];

  const totalStudents = shares.totalStudents; // 500
  const syntheticCount = totalStudents - 3; // 3 student personas + 497 synthetic students = 500 students
  const residences = shuffle(allocateCounts(shares.residenceShares, totalStudents), rand);
  const diets = shuffle(allocateCounts(shares.dietShares, totalStudents), rand);
  const years = shuffle(allocateCounts(shares.yearShares, totalStudents), rand);
  const proteinCount = Math.round(shares.proteinGoalShare * totalStudents);
  const proteinFlags = shuffle(
    Array.from({ length: totalStudents }, (_, i) => i < proteinCount),
    rand,
  );

  // Align first 3 slots with the 3 student personas' known traits by swapping if needed
  const firstNames = [
    "Aarav", "Ishaan", "Diya", "Tanvi", "Rohan", "Neha", "Siddharth", "Pooja",
    "Aditya", "Kriti", "Nikhil", "Sanya", "Varun", "Anjali", "Pranav", "Shreya",
    "Yash", "Nandini", "Karan", "Mitali", "Harsh", "Sakshi", "Dev", "Rutuja",
  ];
  const lastNames = [
    "Patel", "Joshi", "Nair", "Desai", "Kulkarni", "Shah", "Verma", "Rao",
    "Gupta", "Iyer", "Kapoor", "Menon", "Chavan", "Bhat", "Kamble", "Shetty",
  ];

  const syntheticStudents: DbUser[] = [];
  for (let i = 0; i < syntheticCount; i++) {
    const res = residences[i + 3];
    const diet = diets[i + 3];
    const year = Number(years[i + 3]);
    const hostelIdx = i % hostels.length;
    const isOffCampus = res === "family" || res === "flat";
    const hostel = isOffCampus ? hostels[0] : hostels[hostelIdx];
    const dp = dropPoints[hostels.indexOf(hostel)];
    const fn = firstNames[Math.floor(rand() * firstNames.length)];
    const ln = lastNames[Math.floor(rand() * lastNames.length)];
    syntheticStudents.push({
      id: detUuid("student", i + 1),
      name: `${fn} ${ln} #${i + 1}`,
      year,
      residenceType: res,
      diet,
      proteinGoal: proteinFlags[i + 3],
      hostelId: hostel.id,
      dropPointId: dp.id,
      studentVerified: rand() < 0.86,
      onboarded: true,
      personaKey: null,
      isSynthetic: true,
    });
  }

  const users: DbUser[] = [...personaUsers, ...syntheticStudents];

  // 3. Kitchens (15 in mixed onboarding states)
  const kitchenSpecs: Array<{
    name: string;
    fssai: string | null;
    tier: "basic" | "state" | null;
    status: "applied" | "audit" | "trial" | "live" | "paused";
    cap: number;
    rating: number | null;
    complaints: number;
  }> = [
    { name: "Bandra Ghar Ka Khana", fssai: "11524001000101", tier: "state", status: "live", cap: 220, rating: 4.6, complaints: 0 },
    { name: "Pali Protein Kitchen", fssai: "11524001000102", tier: "state", status: "live", cap: 200, rating: 4.7, complaints: 0 },
    { name: "Jain Rasoi Bandra", fssai: "11524001000103", tier: "state", status: "live", cap: 160, rating: 4.5, complaints: 0 },
    { name: "Khar Tiffin Co.", fssai: "11524001000104", tier: "basic", status: "live", cap: 150, rating: 4.4, complaints: 0 },
    { name: "TSEC Macro Bowls", fssai: "11524001000105", tier: "state", status: "live", cap: 180, rating: 4.8, complaints: 0 },
    { name: "Coastal Spice Meals", fssai: "11524001000106", tier: "state", status: "live", cap: 140, rating: 4.3, complaints: 1 },
    { name: "Green Leaf Vegan Lab", fssai: "11524001000107", tier: "basic", status: "live", cap: 110, rating: 4.4, complaints: 0 },
    { name: "Sattvik Bhavan Kitchen", fssai: "11524001000108", tier: "state", status: "live", cap: 150, rating: 4.5, complaints: 0 },
    { name: "Carter Road Bento", fssai: "11524001000109", tier: "basic", status: "trial", cap: 90, rating: 4.2, complaints: 0 },
    { name: "Dadar Express Thali", fssai: "11524001000110", tier: "basic", status: "trial", cap: 80, rating: 3.8, complaints: 1 },
    { name: "Hill Road Wraps & Bowls", fssai: "11524001000111", tier: "state", status: "audit", cap: 100, rating: null, complaints: 0 },
    { name: "Santacruz Student Mess", fssai: "11524001000112", tier: "basic", status: "audit", cap: 120, rating: null, complaints: 0 },
    { name: "Bandra Night Bites", fssai: null, tier: null, status: "applied", cap: 80, rating: null, complaints: 0 },
    { name: "Mahim Millet Kitchen", fssai: null, tier: null, status: "applied", cap: 70, rating: null, complaints: 0 },
    { name: "Old Station Canteen", fssai: "11524001000115", tier: "basic", status: "paused", cap: 90, rating: 3.5, complaints: 3 },
  ];

  const kitchens: DbKitchen[] = kitchenSpecs.map((k, i) => ({
    id: detUuid("kitchen", i + 1),
    name: k.name,
    fssaiNumber: k.fssai,
    licenceTier: k.tier,
    status: k.status,
    dailyCap: k.cap,
    rating: k.rating,
    safetyComplaints7d: k.complaints,
    isSynthetic: true,
  }));

  // 4. 60 kitchen dishes with realistic nutrition + explicit Jain tags + non-rated items
  const liveKitchens = kitchens.filter((k) => k.status === "live");
  const dishTemplates: Array<{
    name: string;
    price: number;
    origPrice: number | null;
    protein: number | null;
    kcal: number | null;
    tags: Diet[];
    nutSrc: "label" | "estimate" | "none";
    hint: string;
  }> = [
    { name: "Paneer Bhurji High-Protein Bowl", price: 12900, origPrice: 15900, protein: 32, kcal: 540, tags: ["veg"], nutSrc: "label", hint: "bowl" },
    { name: "Soya Chunks Masala Thali", price: 9900, origPrice: 12900, protein: 34, kcal: 580, tags: ["veg", "vegan"], nutSrc: "label", hint: "thali" },
    { name: "Moong Dal Chilla + Curd Plate", price: 9500, origPrice: 11500, protein: 24, kcal: 420, tags: ["veg"], nutSrc: "label", hint: "chilla" },
    { name: "Jain Paneer Tikka Quinoa Bowl", price: 13900, origPrice: 16900, protein: 29, kcal: 510, tags: ["jain", "veg"], nutSrc: "label", hint: "jain-bowl" },
    { name: "Jain Moong Dal Khichdi + Kadhi", price: 9900, origPrice: 11900, protein: 18, kcal: 460, tags: ["jain", "veg"], nutSrc: "label", hint: "khichdi" },
    { name: "Jain Rajma Rice Comfort Box", price: 11000, origPrice: 13000, protein: 19, kcal: 520, tags: ["jain", "veg"], nutSrc: "estimate", hint: "rajma" },
    { name: "Jain Besan Chilla & Mint Chutney", price: 8900, origPrice: null, protein: 16, kcal: 340, tags: ["jain", "veg", "vegan"], nutSrc: "label", hint: "chilla" },
    { name: "Jain Kala Chana Masala + Phulka", price: 10500, origPrice: 12500, protein: 21, kcal: 490, tags: ["jain", "veg", "vegan"], nutSrc: "label", hint: "thali" },
    { name: "Jain Tawa Paneer Meal Box", price: 12900, origPrice: 14900, protein: 26, kcal: 530, tags: ["jain", "veg"], nutSrc: "label", hint: "paneer" },
    { name: "Jain Dal Tadka + Jeera Rice", price: 9900, origPrice: null, protein: 15, kcal: 470, tags: ["jain", "veg"], nutSrc: "estimate", hint: "dal-rice" },
    { name: "Jain Tofu & Peanut Stir Bowl", price: 13500, origPrice: 15500, protein: 28, kcal: 480, tags: ["jain", "veg", "vegan"], nutSrc: "label", hint: "tofu" },
    { name: "Egg Bhurji 4-Egg Protein Box", price: 10900, origPrice: 13500, protein: 28, kcal: 490, tags: ["egg"], nutSrc: "label", hint: "egg" },
    { name: "Boiled Egg & Chicken Tikka Salad", price: 14900, origPrice: 17900, protein: 42, kcal: 460, tags: ["nonveg", "egg"], nutSrc: "label", hint: "chicken" },
    { name: "Grilled Chicken Breast Brown Rice", price: 13900, origPrice: 16900, protein: 40, kcal: 540, tags: ["nonveg"], nutSrc: "label", hint: "chicken" },
    { name: "Chicken Keema Pav Power Meal", price: 12900, origPrice: 14900, protein: 31, kcal: 560, tags: ["nonveg"], nutSrc: "estimate", hint: "keema" },
    { name: "Tofu Bhurji Multigrain Wrap", price: 11900, origPrice: 13900, protein: 25, kcal: 430, tags: ["veg", "vegan"], nutSrc: "label", hint: "wrap" },
    { name: "Sprouted Moong & Paneer Salad", price: 9900, origPrice: null, protein: 22, kcal: 330, tags: ["veg"], nutSrc: "label", hint: "salad" },
    { name: "Chole Bhature Campus Plate", price: 9900, origPrice: null, protein: 14, kcal: 640, tags: ["veg"], nutSrc: "estimate", hint: "chole" },
    { name: "Rajma Chawal Homestyle Bowl", price: 9900, origPrice: 11900, protein: 17, kcal: 510, tags: ["veg"], nutSrc: "label", hint: "rajma" },
    { name: "Palak Paneer + 3 Phulka Meal", price: 12900, origPrice: 14900, protein: 23, kcal: 520, tags: ["veg"], nutSrc: "label", hint: "paneer" },
    // Snacks (<300 kcal)
    { name: "Roasted Peanut & Chana Chaats", price: 5900, origPrice: null, protein: 14, kcal: 240, tags: ["veg", "jain", "vegan"], nutSrc: "label", hint: "snack" },
    { name: "Whey Cold Coffee Shake", price: 8900, origPrice: null, protein: 24, kcal: 210, tags: ["veg"], nutSrc: "label", hint: "shake" },
    { name: "3 Boiled Eggs + Pepper Cup", price: 6500, origPrice: null, protein: 19, kcal: 230, tags: ["egg"], nutSrc: "label", hint: "egg" },
    // Missing nutrition data (tested for exclusion counts)
    { name: "Chef Special Daily Sabzi Box", price: 9900, origPrice: null, protein: null, kcal: null, tags: ["veg"], nutSrc: "none", hint: "thali" },
    { name: "Homestyle Dal Fry Combo", price: 9500, origPrice: null, protein: null, kcal: null, tags: ["jain", "veg"], nutSrc: "none", hint: "dal" },
  ];

  const dishes: DbDish[] = [];
  for (let i = 0; i < 60; i++) {
    const tpl = dishTemplates[i % dishTemplates.length];
    const kitchen = liveKitchens[i % liveKitchens.length];
    const variantSuffix = i >= dishTemplates.length ? ` (${kitchen.name.split(" ")[0]})` : "";
    const jitterPaise = i >= dishTemplates.length ? ((i % 3) - 1) * 500 : 0;
    const pricePaise = Math.max(5500, tpl.price + jitterPaise);
    dishes.push({
      id: detUuid("dish", i + 1),
      source: "kitchen",
      swiggyRestaurantId: null,
      swiggyItemId: null,
      kitchenId: kitchen.id,
      kitchenName: kitchen.name,
      name: `${tpl.name}${variantSuffix}`,
      pricePaise,
      originalPricePaise: tpl.origPrice ? Math.max(pricePaise, tpl.origPrice + jitterPaise) : null,
      proteinG: tpl.protein,
      kcal: tpl.kcal,
      dietTags: tpl.tags,
      nutritionSource: tpl.nutSrc,
      imageHint: tpl.hint,
      distanceKm: Number((0.4 + (i % 7) * 0.35).toFixed(1)),
      isSynthetic: true,
    });
  }

  // 5. Plans (Basic ₹99/meal, Protein ₹129/meal, Pass fee ₹99)
  const plans: DbPlan[] = [
    {
      id: detUuid("plan", 1),
      slug: "basic-lunch-dinner",
      name: "Basic Pass · Lunch + Dinner",
      tier: "basic",
      slots: "lunch_dinner",
      mealsPerMonth: 44,
      pricePerMealPaise: 9900,
      passFeePaise: 9900,
      isSynthetic: true,
    },
    {
      id: detUuid("plan", 2),
      slug: "basic-dinner-only",
      name: "Basic Pass · Dinner Only",
      tier: "basic",
      slots: "dinner_only",
      mealsPerMonth: 22,
      pricePerMealPaise: 9900,
      passFeePaise: 9900,
      isSynthetic: true,
    },
    {
      id: detUuid("plan", 3),
      slug: "protein-lunch-dinner",
      name: "Protein Pass · Lunch + Dinner",
      tier: "protein",
      slots: "lunch_dinner",
      mealsPerMonth: 44,
      pricePerMealPaise: 12900,
      passFeePaise: 9900,
      isSynthetic: true,
    },
    {
      id: detUuid("plan", 4),
      slug: "protein-dinner-only",
      name: "Protein Pass · Dinner Only",
      tier: "protein",
      slots: "dinner_only",
      mealsPerMonth: 22,
      pricePerMealPaise: 12900,
      passFeePaise: 9900,
      isSynthetic: true,
    },
  ];

  // 6. ~150 subscribers with 30 days history + upcoming week meals + wallet ledger
  const subscriberCandidates = syntheticStudents.slice(0, 152);
  const subscriptions: DbSubscription[] = [];
  const planMeals: DbPlanMeal[] = [];
  const walletLedger: DbWalletEntry[] = [];

  const vegDishes = dishes.filter((d) => d.dietTags.includes("veg") && d.nutritionSource !== "none");
  const jainDishes = dishes.filter((d) => d.dietTags.includes("jain") && d.nutritionSource !== "none");
  const proteinDishes = dishes.filter((d) => (d.proteinG ?? 0) >= 24 && d.nutritionSource !== "none");

  const pickDishForUser = (user: DbUser, tier: "basic" | "protein", idx: number): DbDish => {
    if (user.diet === "jain") return jainDishes[idx % jainDishes.length];
    if (user.diet === "veg" || user.diet === "vegan") {
      const pool = tier === "protein" ? vegDishes.filter((d) => (d.proteinG ?? 0) >= 20) : vegDishes;
      return pool[idx % pool.length] ?? vegDishes[0];
    }
    const pool = tier === "protein" ? proteinDishes : dishes.filter((d) => d.nutritionSource !== "none");
    return pool[idx % pool.length] ?? dishes[0];
  };

  let mealSeq = 0;
  let walletSeq = 0;

  // Give Riya a rich initial wallet ledger (prior month skip credits -> ₹357 balance) and milestones
  const riya = personaUsers[0];
  walletLedger.push(
    {
      id: detUuid("wallet", ++walletSeq),
      userId: riya.id,
      amountPaise: 12900,
      kind: "skip_credit",
      refId: "hist-meal-riya-1",
      idempotencyKey: null,
      metadata: { note: "Skipped Friday lunch (20h ahead)" },
      expiresAt: `${addDaysIso(anchorDate, 6)}T23:59:59+05:30`, // expiring soon!
      createdAt: `${addDaysIso(anchorDate, -54)}T18:00:00+05:30`,
      isSynthetic: true,
    },
    {
      id: detUuid("wallet", ++walletSeq),
      userId: riya.id,
      amountPaise: 12900,
      kind: "skip_credit",
      refId: "hist-meal-riya-2",
      idempotencyKey: null,
      metadata: { note: "Skipped Tuesday dinner (16h ahead)" },
      expiresAt: `${addDaysIso(anchorDate, 44)}T23:59:59+05:30`,
      createdAt: `${addDaysIso(anchorDate, -16)}T10:15:00+05:30`,
      isSynthetic: true,
    },
    {
      id: detUuid("wallet", ++walletSeq),
      userId: riya.id,
      amountPaise: 9900,
      kind: "refund",
      refId: "hist-rider-late-riya",
      idempotencyKey: null,
      metadata: { note: "Rider late >20 min auto-credit" },
      expiresAt: `${addDaysIso(anchorDate, 52)}T23:59:59+05:30`,
      createdAt: `${addDaysIso(anchorDate, -8)}T13:55:00+05:30`,
      isSynthetic: true,
    },
  );

  subscriberCandidates.forEach((user, idx) => {
    const plan = plans[idx % plans.length];
    const subId = detUuid("sub", idx + 1);
    const startsOn = addDaysIso(anchorDate, -25);
    const endsOn = addDaysIso(anchorDate, 5);
    const status = idx < 142 ? "active" : idx < 147 ? "paused" : "cancelled";
    subscriptions.push({
      id: subId,
      userId: user.id,
      planId: plan.id,
      status,
      lockedPricePerMealPaise: plan.pricePerMealPaise,
      startsOn,
      endsOn,
      pausedUntil: status === "paused" ? addDaysIso(anchorDate, 3) : null,
      isSynthetic: true,
    });

    if (status === "cancelled") return;

    const slotsForPlan: Array<"lunch" | "dinner"> =
      plan.slots === "lunch_dinner" ? ["lunch", "dinner"] : ["dinner"];

    // Generate 15 historical weekdays (-20 to -1) + today (0) + next 6 days (+1..+6)
    for (let dOffset = -14; dOffset <= 6; dOffset++) {
      const dateStr = addDaysIso(anchorDate, dOffset);
      const dayOfWeek = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) continue; // weekdays only

      for (const slot of slotsForPlan) {
        const dish = pickDishForUser(user, plan.tier, mealSeq);
        const slotTime = slot === "lunch" ? "13:00" : "20:00";
        const slotStartsAt = istTimestamp(dateStr, slotTime);

        let mealStatus: DbPlanMeal["status"] = "planned";
        let skippedAt: string | null = null;

        if (dOffset < 0) {
          const roll = rand();
          if (roll < 0.09) {
            mealStatus = "skipped";
            skippedAt = istTimestamp(addDaysIso(dateStr, -1), "12:00");
          } else if (roll < 0.12) {
            mealStatus = "late_skip";
            skippedAt = istTimestamp(dateStr, slot === "lunch" ? "09:00" : "16:00");
          } else if (roll < 0.14) {
            mealStatus = "missed";
          } else {
            mealStatus = "delivered";
          }
        } else if (dOffset === 0 && rand() < 0.10) {
          mealStatus = "skipped";
          skippedAt = istTimestamp(addDaysIso(dateStr, -1), "18:00");
        }

        const mealId = detUuid("plan_meal", ++mealSeq);
        planMeals.push({
          id: mealId,
          subscriptionId: subId,
          userId: user.id,
          dropPointId: user.dropPointId,
          date: dateStr,
          slot,
          slotStartsAt,
          dishId: dish.id,
          dishName: dish.name,
          kitchenName: dish.kitchenName,
          pricePaise: plan.pricePerMealPaise,
          status: mealStatus,
          skippedAt,
          isSynthetic: true,
        });

        if (mealStatus === "skipped" || mealStatus === "late_skip") {
          const creditPaise = mealStatus === "skipped" ? plan.pricePerMealPaise : Math.round(plan.pricePerMealPaise * 0.5);
          const createdAt = skippedAt ?? slotStartsAt;
          const expiresAt = `${addDaysIso(dateStr, 60)}T23:59:59+05:30`;
          walletLedger.push({
            id: detUuid("wallet", ++walletSeq),
            userId: user.id,
            amountPaise: creditPaise,
            kind: mealStatus === "skipped" ? "skip_credit" : "late_skip_credit",
            refId: mealId,
            idempotencyKey: null,
            metadata: { synthetic: true },
            expiresAt,
            createdAt,
            isSynthetic: true,
          });
          // ~62% of skip credits redeemed within 30 days
          if (dOffset < -2 && rand() < 0.62) {
            const redeemAmt = Math.min(creditPaise, 8000);
            walletLedger.push({
              id: detUuid("wallet", ++walletSeq),
              userId: user.id,
              amountPaise: -redeemAmt,
              kind: rand() < 0.3 ? "redeem_dineout" : "redeem_food",
              refId: `ord-${mealId.slice(0, 8)}`,
              idempotencyKey: null,
              metadata: { synthetic: true },
              expiresAt: null,
              createdAt: istTimestamp(addDaysIso(dateStr, 2), "19:30"),
              isSynthetic: true,
            });
          }
        }
      }
    }
  });

  // 7. 40 historical windows + window orders + rider runs
  const windows: DbWindow[] = [];
  const windowOrders: DbWindowOrder[] = [];
  const riderRuns: DbRiderRun[] = [];
  const riderNames = ["Suresh K.", "Ramesh P.", "Amit V.", "Deepak M.", "Ganesh T."];
  let woSeq = 0;

  for (let i = 0; i < 40; i++) {
    const dayOffset = -Math.floor(i / 2);
    const dateStr = addDaysIso(anchorDate, dayOffset);
    const isLunch = i % 2 === 0;
    const dp = dropPoints[i % dropPoints.length];
    const slotAt = istTimestamp(dateStr, isLunch ? "13:00" : "17:00");
    const cutoffAt = istTimestamp(dateStr, isLunch ? "12:15" : "16:15");
    const isToday = dayOffset === 0;
    const status: DbWindow["status"] = isToday ? "open" : i % 9 === 0 ? "cancelled" : "delivered";
    const winId = detUuid("window", i + 1);
    windows.push({
      id: winId,
      dropPointId: dp.id,
      label: isLunch ? "1 PM Lunch Window" : "5 PM Snacks Window",
      slotAt,
      cutoffAt,
      status,
      minOrders: 8,
      windowFeePaise: 500,
      isSynthetic: true,
    });

    const ordersInWindow = status === "cancelled" ? 5 : isToday ? 6 : 9 + (i % 7);
    for (let j = 0; j < ordersInWindow; j++) {
      const stu = syntheticStudents[(i * 11 + j) % syntheticStudents.length];
      windowOrders.push({
        id: detUuid("window_order", ++woSeq),
        windowId: winId,
        userId: stu.id,
        restaurantId: `rest-${(j % 6) + 1}`,
        amountPaise: 9000 + (j % 5) * 1500,
        status: status === "cancelled" ? "converted_normal" : "batched",
        isSynthetic: true,
        createdAt: istTimestamp(dateStr, isLunch ? "11:40" : "15:40"),
      });
    }

    if (status === "delivered") {
      const late = i % 10 === 0; // 90% on-time!
      const startedAt = istTimestamp(dateStr, isLunch ? "12:30" : "16:30");
      const droppedAt = istTimestamp(dateStr, isLunch ? (late ? "13:26" : "12:56") : late ? "17:25" : "16:55");
      riderRuns.push({
        id: detUuid("rider_run", i + 1),
        windowId: winId,
        batchRef: `BATCH-${dateStr.replace(/-/g, "")}-${String(i + 1).padStart(2, "0")}`,
        riderName: riderNames[i % riderNames.length],
        status: "dropped",
        guaranteedPayPaise: 15000,
        ordersCount: ordersInWindow,
        startedAt,
        droppedAt,
        isSynthetic: true,
      });
    }
  }

  // 8. 25 pools + pool members
  const pools: DbPool[] = [];
  const poolMembers: DbPoolMember[] = [];
  const poolRestaurants = [
    { id: "rest-1", name: "Bandra Biryani House" },
    { id: "rest-2", name: "Pali Protein Bowls" },
    { id: "rest-3", name: "Jain Rasoi Express" },
    { id: "rest-4", name: "Chai & Momo Junction" },
  ];

  for (let i = 0; i < 25; i++) {
    const dayOffset = i < 4 ? 0 : -(i % 14) - 1;
    const dateStr = addDaysIso(anchorDate, dayOffset);
    const hostel = hostels[i % hostels.length];
    const host = syntheticStudents[(i * 7) % syntheticStudents.length];
    const rest = poolRestaurants[i % poolRestaurants.length];
    const poolId = detUuid("pool", i + 1);
    const status: DbPool["status"] = i < 3 ? "open" : i % 8 === 0 ? "cancelled" : "placed";
    pools.push({
      id: poolId,
      hostId: host.id,
      hostelId: hostel.id,
      restaurantId: rest.id,
      restaurantName: rest.name,
      expiresAt: istTimestamp(dateStr, "20:15"),
      status,
      tier: i % 2 === 0 ? 10 : 5,
      createdAt: istTimestamp(dateStr, "19:50"),
      isSynthetic: true,
    });

    const memberCount = 3 + (i % 4);
    for (let m = 0; m < memberCount; m++) {
      const mem = m === 0 ? host : syntheticStudents[(i * 7 + m + 1) % syntheticStudents.length];
      poolMembers.push({
        poolId,
        userId: mem.id,
        alias: `${mem.name.split(" ")[0]}., Block ${(i % 3) + 1}`,
        amountPaise: 14000 + m * 2500,
        paid: true,
        isSynthetic: true,
      });
    }
  }

  // 9. 10 squads + squad members
  const squads: DbSquad[] = [];
  const squadMembers: DbSquadMember[] = [];
  const dineoutVenues = [
    { id: "dine-1", name: "Social Bandra" },
    { id: "dine-2", name: "Bandra Born Bistro" },
    { id: "dine-3", name: "Global Fusion Kitchen" },
  ];
  for (let i = 0; i < 10; i++) {
    const dayOffset = i === 0 ? 0 : -(i % 10) - 1;
    const dateStr = addDaysIso(anchorDate, dayOffset);
    const venue = dineoutVenues[i % dineoutVenues.length];
    const host = syntheticStudents[(i * 5) % syntheticStudents.length];
    const squadId = detUuid("squad", i + 1);
    squads.push({
      id: squadId,
      hostId: host.id,
      dineoutRestaurantId: venue.id,
      restaurantName: venue.name,
      slotAt: istTimestamp(dateStr, "16:30"),
      occasion: i % 3 === 0 ? "post_exam" : i % 3 === 1 ? "birthday" : "society",
      status: i === 0 ? "booked" : "settled",
      depositPerHeadPaise: 10000,
      billPaise: i === 0 ? null : 240000 + i * 20000,
      discountPct: i % 2 === 0 ? 20 : 15,
      createdAt: istTimestamp(dateStr, "12:00"),
      isSynthetic: true,
    });
    const headCount = 4 + (i % 4);
    for (let m = 0; m < headCount; m++) {
      const mem = m === 0 ? host : syntheticStudents[(i * 5 + m + 1) % syntheticStudents.length];
      squadMembers.push({
        squadId,
        userId: mem.id,
        isStudent: mem.studentVerified,
        sharePaise: i === 0 ? null : 42000,
        paid: i !== 0,
        arrived: i !== 0,
        isSynthetic: true,
      });
    }
  }

  // 10. Shelf bags (for recent drop-point occupancy)
  const shelfBags: DbShelfBag[] = [];
  for (let i = 0; i < 18; i++) {
    const dp = dropPoints[i % dropPoints.length];
    const stu = syntheticStudents[i];
    const otp = String(1000 + ((i * 733 + 4821) % 9000));
    shelfBags.push({
      id: detUuid("shelf_bag", i + 1),
      dropPointId: dp.id,
      orderRef: `PASS-${String(i + 101)}`,
      userId: stu.id,
      otp,
      compartment: dp.kind === "locker" ? `L-${(i % 12) + 1}` : null,
      status: i < 12 ? "collected" : "waiting",
      placedAt: istTimestamp(anchorDate, "13:02"),
      holdUntil: istTimestamp(anchorDate, "13:47"),
      collectedAt: i < 12 ? istTimestamp(anchorDate, "13:18") : null,
      isSynthetic: true,
    });
  }

  // 11. Milestones for personas
  const milestones: DbMilestone[] = [
    {
      id: detUuid("milestone", 1),
      userId: riya.id,
      kind: "biryani_15",
      title: "15th Biryani This Year",
      progress: 11,
      target: 15,
      rewardText: "15% off next biryani",
      unlockedAt: null,
      isSynthetic: true,
    },
    {
      id: detUuid("milestone", 2),
      userId: riya.id,
      kind: "streak_7",
      title: "7-Day Pass Streak",
      progress: 5,
      target: 7,
      rewardText: "Surprise Campus Treat",
      unlockedAt: null,
      isSynthetic: true,
    },
    {
      id: detUuid("milestone", 3),
      userId: riya.id,
      kind: "pass_10",
      title: "10 Hostel Pass Meals",
      progress: 10,
      target: 10,
      rewardText: "Free Dessert Unlocked",
      unlockedAt: istTimestamp(addDaysIso(anchorDate, -3), "20:30"),
      isSynthetic: true,
    },
  ];

  const payload = {
    seed,
    anchorDate,
    dropPoints,
    hostels,
    users,
    kitchens,
    dishes,
    plans,
    subscriptions,
    planMeals,
    walletLedger,
    windows,
    windowOrders,
    riderRuns,
    shelfBags,
    pools,
    poolMembers,
    squads,
    squadMembers,
    milestones,
  };

  const hash = crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");

  return {
    ...payload,
    hash,
  };
}

function sqlVal(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) {
    if (v.length === 0) return "'{}'";
    return `ARRAY[${v.map((x) => `'${String(x).replace(/'/g, "''")}'`).join(",")}]::diet_enum[]`;
  }
  if (typeof v === "object") {
    return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(v).replace(/'/g, "''")}'`;
}

export function buildSeedSql(ds: SyntheticDataset): string {
  const lines: string[] = [
    "-- Generated by scripts/generate-synthetic.ts — deterministic seed",
    `-- Seed: ${ds.seed} | Anchor: ${ds.anchorDate} | Hash: ${ds.hash}`,
    "begin;",
    "truncate table club_orders, clubs, eval_runs, reel_matches, milestones, squad_members, squads, pool_members, pools, shelf_bags, rider_runs, window_orders, windows, wallet_ledger, swipe_skip_signals, plan_meals, subscriptions, plans, dishes, kitchens, users, hostels, drop_points cascade;",
    "",
  ];

  for (const dp of ds.dropPoints) {
    lines.push(
      `insert into drop_points (id, name, kind, lat, lng, capacity, staffed, is_synthetic) values (${sqlVal(dp.id)}, ${sqlVal(dp.name)}, ${sqlVal(dp.kind)}, ${dp.lat}, ${dp.lng}, ${dp.capacity}, ${dp.staffed}, ${dp.isSynthetic});`,
    );
  }
  for (const h of ds.hostels) {
    lines.push(
      `insert into hostels (id, name, lat, lng, residents, drop_point_id, is_synthetic) values (${sqlVal(h.id)}, ${sqlVal(h.name)}, ${h.lat}, ${h.lng}, ${h.residents}, ${sqlVal(h.dropPointId)}, ${h.isSynthetic});`,
    );
  }
  for (const u of ds.users) {
    lines.push(
      `insert into users (id, name, year, residence_type, diet, protein_goal, hostel_id, drop_point_id, student_verified, onboarded, persona_key, is_synthetic) values (${sqlVal(u.id)}, ${sqlVal(u.name)}, ${sqlVal(u.year)}, ${sqlVal(u.residenceType)}, ${sqlVal(u.diet)}, ${u.proteinGoal}, ${sqlVal(u.hostelId)}, ${sqlVal(u.dropPointId)}, ${u.studentVerified}, ${u.onboarded}, ${sqlVal(u.personaKey)}, ${u.isSynthetic});`,
    );
  }
  for (const k of ds.kitchens) {
    lines.push(
      `insert into kitchens (id, name, fssai_number, licence_tier, status, daily_cap, rating, safety_complaints_7d, is_synthetic) values (${sqlVal(k.id)}, ${sqlVal(k.name)}, ${sqlVal(k.fssaiNumber)}, ${sqlVal(k.licenceTier)}, ${sqlVal(k.status)}, ${k.dailyCap}, ${sqlVal(k.rating)}, ${k.safetyComplaints7d}, ${k.isSynthetic});`,
    );
  }
  for (const d of ds.dishes) {
    lines.push(
      `insert into dishes (id, source, swiggy_restaurant_id, swiggy_item_id, kitchen_id, name, price_paise, original_price_paise, protein_g, kcal, diet_tags, nutrition_source, image_hint, distance_km, is_synthetic) values (${sqlVal(d.id)}, ${sqlVal(d.source)}, ${sqlVal(d.swiggyRestaurantId)}, ${sqlVal(d.swiggyItemId)}, ${sqlVal(d.kitchenId)}, ${sqlVal(d.name)}, ${d.pricePaise}, ${sqlVal(d.originalPricePaise)}, ${sqlVal(d.proteinG)}, ${sqlVal(d.kcal)}, ${sqlVal(d.dietTags)}, ${sqlVal(d.nutritionSource)}, ${sqlVal(d.imageHint)}, ${d.distanceKm}, ${d.isSynthetic});`,
    );
  }
  for (const p of ds.plans) {
    lines.push(
      `insert into plans (id, slug, name, tier, slots, meals_per_month, price_per_meal_paise, pass_fee_paise, is_synthetic) values (${sqlVal(p.id)}, ${sqlVal(p.slug)}, ${sqlVal(p.name)}, ${sqlVal(p.tier)}, ${sqlVal(p.slots)}, ${p.mealsPerMonth}, ${p.pricePerMealPaise}, ${p.passFeePaise}, ${p.isSynthetic});`,
    );
  }
  for (const s of ds.subscriptions) {
    lines.push(
      `insert into subscriptions (id, user_id, plan_id, status, locked_price_per_meal_paise, starts_on, ends_on, paused_until, is_synthetic) values (${sqlVal(s.id)}, ${sqlVal(s.userId)}, ${sqlVal(s.planId)}, ${sqlVal(s.status)}, ${s.lockedPricePerMealPaise}, ${sqlVal(s.startsOn)}, ${sqlVal(s.endsOn)}, ${sqlVal(s.pausedUntil)}, ${s.isSynthetic});`,
    );
  }
  for (const m of ds.planMeals) {
    lines.push(
      `insert into plan_meals (id, subscription_id, user_id, drop_point_id, date, slot, slot_starts_at, dish_id, price_paise, status, skipped_at, is_synthetic) values (${sqlVal(m.id)}, ${sqlVal(m.subscriptionId)}, ${sqlVal(m.userId)}, ${sqlVal(m.dropPointId)}, ${sqlVal(m.date)}, ${sqlVal(m.slot)}, ${sqlVal(m.slotStartsAt)}, ${sqlVal(m.dishId)}, ${m.pricePaise}, ${sqlVal(m.status)}, ${sqlVal(m.skippedAt)}, ${m.isSynthetic});`,
    );
  }
  for (const w of ds.walletLedger) {
    lines.push(
      `insert into wallet_ledger (id, user_id, amount_paise, kind, ref_id, idempotency_key, metadata, expires_at, created_at, is_synthetic) values (${sqlVal(w.id)}, ${sqlVal(w.userId)}, ${w.amountPaise}, ${sqlVal(w.kind)}, ${sqlVal(w.refId)}, ${sqlVal(w.idempotencyKey)}, ${sqlVal(w.metadata)}, ${sqlVal(w.expiresAt)}, ${sqlVal(w.createdAt)}, ${w.isSynthetic});`,
    );
  }
  for (const win of ds.windows) {
    lines.push(
      `insert into windows (id, drop_point_id, label, slot_at, cutoff_at, status, min_orders, window_fee_paise, is_synthetic) values (${sqlVal(win.id)}, ${sqlVal(win.dropPointId)}, ${sqlVal(win.label)}, ${sqlVal(win.slotAt)}, ${sqlVal(win.cutoffAt)}, ${sqlVal(win.status)}, ${win.minOrders}, ${win.windowFeePaise}, ${win.isSynthetic});`,
    );
  }
  for (const wo of ds.windowOrders) {
    lines.push(
      `insert into window_orders (id, window_id, user_id, restaurant_id, cart_snapshot, amount_paise, status, is_synthetic, created_at) values (${sqlVal(wo.id)}, ${sqlVal(wo.windowId)}, ${sqlVal(wo.userId)}, ${sqlVal(wo.restaurantId)}, '{}'::jsonb, ${wo.amountPaise}, ${sqlVal(wo.status)}, ${wo.isSynthetic}, ${sqlVal(wo.createdAt)});`,
    );
  }
  for (const rr of ds.riderRuns) {
    lines.push(
      `insert into rider_runs (id, window_id, batch_ref, rider_name, status, guaranteed_pay_paise, orders_count, started_at, dropped_at, is_synthetic) values (${sqlVal(rr.id)}, ${sqlVal(rr.windowId)}, ${sqlVal(rr.batchRef)}, ${sqlVal(rr.riderName)}, ${sqlVal(rr.status)}, ${rr.guaranteedPayPaise}, ${rr.ordersCount}, ${sqlVal(rr.startedAt)}, ${sqlVal(rr.droppedAt)}, ${rr.isSynthetic});`,
    );
  }
  for (const sb of ds.shelfBags) {
    lines.push(
      `insert into shelf_bags (id, drop_point_id, order_ref, user_id, otp, compartment, status, placed_at, hold_until, collected_at, is_synthetic) values (${sqlVal(sb.id)}, ${sqlVal(sb.dropPointId)}, ${sqlVal(sb.orderRef)}, ${sqlVal(sb.userId)}, ${sqlVal(sb.otp)}, ${sqlVal(sb.compartment)}, ${sqlVal(sb.status)}, ${sqlVal(sb.placedAt)}, ${sqlVal(sb.holdUntil)}, ${sqlVal(sb.collectedAt)}, ${sb.isSynthetic});`,
    );
  }
  for (const pl of ds.pools) {
    lines.push(
      `insert into pools (id, host_id, hostel_id, restaurant_id, restaurant_name, expires_at, status, tier, created_at, is_synthetic) values (${sqlVal(pl.id)}, ${sqlVal(pl.hostId)}, ${sqlVal(pl.hostelId)}, ${sqlVal(pl.restaurantId)}, ${sqlVal(pl.restaurantName)}, ${sqlVal(pl.expiresAt)}, ${sqlVal(pl.status)}, ${pl.tier}, ${sqlVal(pl.createdAt)}, ${pl.isSynthetic});`,
    );
  }
  for (const pm of ds.poolMembers) {
    lines.push(
      `insert into pool_members (pool_id, user_id, alias, items, amount_paise, paid, is_synthetic) values (${sqlVal(pm.poolId)}, ${sqlVal(pm.userId)}, ${sqlVal(pm.alias)}, '[]'::jsonb, ${pm.amountPaise}, ${pm.paid}, ${pm.isSynthetic});`,
    );
  }
  for (const sq of ds.squads) {
    lines.push(
      `insert into squads (id, host_id, dineout_restaurant_id, restaurant_name, slot_at, occasion, status, deposit_per_head_paise, bill_paise, discount_pct, created_at, is_synthetic) values (${sqlVal(sq.id)}, ${sqlVal(sq.hostId)}, ${sqlVal(sq.dineoutRestaurantId)}, ${sqlVal(sq.restaurantName)}, ${sqlVal(sq.slotAt)}, ${sqlVal(sq.occasion)}, ${sqlVal(sq.status)}, ${sq.depositPerHeadPaise}, ${sqlVal(sq.billPaise)}, ${sq.discountPct}, ${sqlVal(sq.createdAt)}, ${sq.isSynthetic});`,
    );
  }
  for (const sm of ds.squadMembers) {
    lines.push(
      `insert into squad_members (squad_id, user_id, is_student, share_paise, paid, arrived, is_synthetic) values (${sqlVal(sm.squadId)}, ${sqlVal(sm.userId)}, ${sm.isStudent}, ${sqlVal(sm.sharePaise)}, ${sm.paid}, ${sm.arrived}, ${sm.isSynthetic});`,
    );
  }
  for (const ms of ds.milestones) {
    lines.push(
      `insert into milestones (id, user_id, kind, title, progress, target, reward_text, unlocked_at, is_synthetic) values (${sqlVal(ms.id)}, ${sqlVal(ms.userId)}, ${sqlVal(ms.kind)}, ${sqlVal(ms.title)}, ${ms.progress}, ${ms.target}, ${sqlVal(ms.rewardText)}, ${sqlVal(ms.unlockedAt)}, ${ms.isSynthetic});`,
    );
  }

  lines.push("commit;");
  return lines.join("\n");
}

export function writeSyntheticOutputs(ds: SyntheticDataset, rootDir = process.cwd()): void {
  const synthDir = path.resolve(rootDir, "fixtures/synthetic");
  fs.mkdirSync(synthDir, { recursive: true });

  const collections: Record<string, unknown> = {
    meta: { seed: ds.seed, anchorDate: ds.anchorDate, hash: ds.hash },
    drop_points: ds.dropPoints,
    hostels: ds.hostels,
    users: ds.users,
    kitchens: ds.kitchens,
    dishes: ds.dishes,
    plans: ds.plans,
    subscriptions: ds.subscriptions,
    plan_meals: ds.planMeals,
    wallet_ledger: ds.walletLedger,
    windows: ds.windows,
    window_orders: ds.windowOrders,
    rider_runs: ds.riderRuns,
    shelf_bags: ds.shelfBags,
    pools: ds.pools,
    pool_members: ds.poolMembers,
    squads: ds.squads,
    squad_members: ds.squadMembers,
    milestones: ds.milestones,
  };

  for (const [name, data] of Object.entries(collections)) {
    fs.writeFileSync(path.join(synthDir, `${name}.json`), JSON.stringify(data, null, 2) + "\n", "utf-8");
  }

  const sqlPath = path.resolve(rootDir, "supabase/seed.sql");
  fs.mkdirSync(path.dirname(sqlPath), { recursive: true });
  fs.writeFileSync(sqlPath, buildSeedSql(ds) + "\n", "utf-8");
}

// Run only when invoked directly via `tsx scripts/generate-synthetic.ts`
const isEntry =
  typeof process !== "undefined" &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntry) {
  const dataset = generateSyntheticDataset();
  writeSyntheticOutputs(dataset);
  console.log(
    `Generated synthetic dataset: ${dataset.users.length} users, ${dataset.kitchens.length} kitchens, ${dataset.dishes.length} dishes, ${dataset.subscriptions.length} subscriptions, ${dataset.planMeals.length} plan_meals, ${dataset.walletLedger.length} wallet entries. Hash=${dataset.hash.slice(0, 12)}`,
  );
}
