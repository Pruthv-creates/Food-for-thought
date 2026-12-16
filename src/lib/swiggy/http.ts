/** Small helpers shared by the /api/swiggy/* route handlers. */
import { z } from "zod";
import { getPersona } from "@/lib/api/persona";
import { getGateway } from "./gateway";
import { campus } from "./mock/fixtures";

export const gatewayFor = (req: Request) => getGateway(getPersona(req));

export const IdParam = z.string().min(1).max(80);

/** Query string → object, with lat/lng defaulting to the campus gate (CAMPUS_LAT/LNG). */
export function geoParams(req: Request) {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries());
  const c = campus();
  return { lat: String(c.lat), lng: String(c.lng), ...params };
}
