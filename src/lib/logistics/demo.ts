export const personaIds = {
  riya: "1",
  kabir: "2",
  meera: "3",
  ops: "8",
  admin: "13",
} as const;
export type Persona = keyof typeof personaIds;
export function personaKey(key: string | null): Persona {
  return key && Object.hasOwn(personaIds, key) ? (key as Persona) : "riya";
}
export type Item = {
  name: string;
  restaurant: string;
  price: number;
  qty: number;
  alias?: string;
};
export const people = [
  "Shreyas K.",
  "Riya R.",
  "Kabir S.",
  "Meera D.",
  "Ankit J.",
  "Diya B.",
  "Sam T.",
  "Nina P.",
  "Ops desk",
  "Veer J.",
  "Asha D.",
  "Isha G.",
  "Nikhil P.",
  "College admin",
].map((name, i) => ({
  id: String(i),
  name,
  block: i === 7 ? "A" : "B",
  verified: i < 6 || (i > 8 && i < 13),
  ops: i === 8,
}));
export const points = [
  {
    id: "b",
    name: "Block B • Main lobby",
    kind: "shelf",
    lat: 19.064,
    lng: 72.836,
    capacity: 48,
    staffed: true,
  },
  {
    id: "a",
    name: "Block A • East gate",
    kind: "locker",
    lat: 19.065,
    lng: 72.837,
    capacity: 24,
    staffed: false,
  },
];
export const terminal = (s: string) =>
  ["Delivered", "Collected", "Expired", "Cancelled"].includes(s);
export { formatINR as money } from "@/lib/client/format";
export const slotLabel = (ms: number) =>
  new Date(ms).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
export const clock = (t: number) =>
  new Date(t).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
