import type { Persona } from "@/contracts/common";
import type { UserProfile } from "@/contracts/engine";
import { getDb } from "../client";
import type { DbUser, UpdateUserPatch } from "../types";

export function toUserProfile(u: DbUser): UserProfile {
  return {
    id: u.id,
    persona: u.personaKey ?? "riya",
    name: u.name,
    year: u.year,
    residenceType: u.residenceType,
    diet: u.diet,
    proteinGoal: u.proteinGoal,
    hostelId: u.hostelId,
    dropPointId: u.dropPointId,
    studentVerified: u.studentVerified,
    onboarded: u.onboarded,
  };
}

export async function getUserForPersona(persona: Persona): Promise<DbUser> {
  const db = getDb();
  const user = await db.getUserByPersona(persona);
  if (!user) throw new Error(`Seeded persona missing: ${persona}`);
  return user;
}

export async function updatePersonaProfile(persona: Persona, patch: UpdateUserPatch): Promise<UserProfile> {
  const db = getDb();
  const user = await getUserForPersona(persona);
  const updated = await db.updateUser(user.id, patch);
  return toUserProfile(updated);
}

export async function listPersonaSummaries() {
  const db = getDb();
  const all = await db.listUsers();
  const order: Persona[] = ["riya", "kabir", "meera", "ops", "admin"];
  const descriptions: Record<Persona, string> = {
    riya: "2nd yr · PG without meals · Veg · Tracks protein",
    kabir: "3rd yr · Lives with family · Non-veg · Commutes",
    meera: "1st yr · College hostel without mess · Jain",
    ops: "Swiggy city lead · Batches, economics & kitchens",
    admin: "College warden / admin · Anonymised campus report",
  };
  return order
    .map((key) => all.find((u) => u.personaKey === key))
    .filter((u): u is DbUser => Boolean(u))
    .map((u) => {
      const key = u.personaKey as Persona;
      const isInternal = key === "ops" || key === "admin";
      return {
        persona: key,
        name: u.name,
        description: descriptions[key],
        residenceType: isInternal ? null : u.residenceType,
        diet: isInternal ? null : u.diet,
      };
    });
}
