import type { Persona } from "@/contracts/common";
import type {
  PersonaSummary,
  UserProfile,
  WalletSummary,
} from "@/contracts/engine";
import type { z } from "zod";

type PersonaSummaryType = z.infer<typeof PersonaSummary>;

const MOCK_PROFILES: Record<Persona, UserProfile> = {
  riya: {
    id: "u_riya",
    persona: "riya",
    name: "Riya Sharma",
    year: 2,
    residenceType: "pg_no_meals",
    diet: "veg",
    proteinGoal: true,
    hostelId: "h_tsec_pg_north",
    dropPointId: "dp_tsec_gate",
    studentVerified: true,
    onboarded: true,
  },
  kabir: {
    id: "u_kabir",
    persona: "kabir",
    name: "Kabir Mehta",
    year: 3,
    residenceType: "family",
    diet: "nonveg",
    proteinGoal: false,
    hostelId: null,
    dropPointId: "dp_tsec_gate",
    studentVerified: true,
    onboarded: true,
  },
  meera: {
    id: "u_meera",
    persona: "meera",
    name: "Meera Jain",
    year: 1,
    residenceType: "hostel_no_mess",
    diet: "jain",
    proteinGoal: false,
    hostelId: "h_tsec_hostel_a",
    dropPointId: "dp_hostel_a",
    studentVerified: true,
    onboarded: true,
  },
  ops: {
    id: "u_ops",
    persona: "ops",
    name: "Arjun (Swiggy Ops)",
    year: null,
    residenceType: "flat",
    diet: "other",
    proteinGoal: false,
    hostelId: null,
    dropPointId: null,
    studentVerified: false,
    onboarded: true,
  },
  admin: {
    id: "u_admin",
    persona: "admin",
    name: "Dr. Kulkarni (Warden)",
    year: null,
    residenceType: "hostel_mess",
    diet: "veg",
    proteinGoal: false,
    hostelId: "h_tsec_hostel_a",
    dropPointId: null,
    studentVerified: false,
    onboarded: true,
  },
};

const MOCK_PERSONAS: PersonaSummaryType[] = [
  {
    persona: "riya",
    name: "Riya",
    description: "2nd year · PG without meals · tracks protein",
    residenceType: "pg_no_meals",
    diet: "veg",
  },
  {
    persona: "kabir",
    name: "Kabir",
    description: "3rd year · Lives with family · commutes",
    residenceType: "family",
    diet: "nonveg",
  },
  {
    persona: "meera",
    name: "Meera",
    description: "1st year · Hostel without mess · Jain",
    residenceType: "hostel_no_mess",
    diet: "jain",
  },
  {
    persona: "ops",
    name: "Ops (Swiggy lead)",
    description: "City ops · batches & unit economics",
    residenceType: null,
    diet: null,
  },
  {
    persona: "admin",
    name: "Admin (College)",
    description: "Warden · campus counts report",
    residenceType: null,
    diet: null,
  },
];

const MOCK_WALLETS: Record<Persona, WalletSummary> = {
  riya: {
    balancePaise: 11000,
    expiringSoon: { amountPaise: 5500, on: "2026-12-28" },
    nonCashable: true,
  },
  kabir: {
    balancePaise: 4500,
    expiringSoon: null,
    nonCashable: true,
  },
  meera: {
    balancePaise: 22000,
    expiringSoon: null,
    nonCashable: true,
  },
  ops: {
    balancePaise: 0,
    expiringSoon: null,
    nonCashable: true,
  },
  admin: {
    balancePaise: 0,
    expiringSoon: null,
    nonCashable: true,
  },
};

/**
 * Checks whether mock responses are enabled for a given API path via `NEXT_PUBLIC_USE_MOCKS`.
 * Supports `"true"`, `"false"`, or comma-separated path prefixes (e.g. `"/api/me,/api/wallet"`).
 */
export function isMockEnabled(path: string): boolean {
  const flag = process.env.NEXT_PUBLIC_USE_MOCKS?.trim();
  if (!flag || flag === "false" || flag === "0") return false;
  if (flag === "true" || flag === "1" || flag === "all") return true;

  const cleanPath = path.split("?")[0];
  const prefixes = flag
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return prefixes.some((prefix) => cleanPath === prefix || cleanPath.startsWith(prefix));
}

/**
 * Returns contract-valid mock data for unbuilt endpoints when `NEXT_PUBLIC_USE_MOCKS` is enabled.
 */
export function getMockResponse(
  method: "GET" | "POST" | "PATCH",
  path: string,
  persona: Persona,
  body?: unknown,
): { ok: true; data: unknown } | null {
  const cleanPath = path.split("?")[0];

  if (cleanPath === "/api/me") {
    if (method === "GET") {
      return { ok: true, data: MOCK_PROFILES[persona] };
    }
    if (method === "PATCH" && body && typeof body === "object") {
      MOCK_PROFILES[persona] = {
        ...MOCK_PROFILES[persona],
        ...(body as Partial<UserProfile>),
      };
      return { ok: true, data: MOCK_PROFILES[persona] };
    }
  }

  if (cleanPath === "/api/demo/personas" && method === "GET") {
    return { ok: true, data: MOCK_PERSONAS };
  }

  if (cleanPath === "/api/wallet" && method === "GET") {
    return { ok: true, data: MOCK_WALLETS[persona] };
  }

  return null;
}
