/**
 * One MCP connection per Swiggy server (Food, Dineout, Instamart), reused for every call. Server-only.
 * callTool: 20 s timeout, at most 3 calls at a time per server, one retry on network errors and only for
 * tools in READ_TOOLS. After a 429 (too many calls) every call fails at once for 30 s, so we don't make it worse. Anything that can order, book or pay is never retried, because Swiggy does not
 * de-duplicate those calls.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import { StreamableHTTPClientTransport, StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { ListToolsResultSchema, McpError, type Tool } from "@modelcontextprotocol/sdk/types.js";
import { ApiError } from "@/lib/api/respond";
import { loggedIn, oauthProvider, refreshIfNeeded, swiggyFetch } from "./oauth";

export const SERVERS = ["food", "dineout", "instamart"] as const;
export type SwiggyServer = (typeof SERVERS)[number];

const TIMEOUT_MS = 20_000;
const MAX_PARALLEL = 3;
const BUSY_PAUSE_MS = 30_000;

/** Tools that change nothing. Only these may be retried. */
export const READ_TOOLS: ReadonlySet<string> = new Set([
  "get_addresses",
  "search_restaurants",
  "get_restaurant_menu",
  "search_menu",
  "get_food_cart",
  "fetch_food_coupons",
  "get_payment_options",
  "get_food_orders",
  "get_food_order_details",
  "track_food_order",
  "search_restaurants_dineout",
  "get_available_slots",
  "search_products",
  "get_cart",
]);

type Connection = { client: Promise<Client> | null; tools: number | null; active: number; waiting: (() => void)[] };
type State = {
  servers: Record<SwiggyServer, Connection>;
  /** Connections are opened one after another, as Swiggy asks. */
  queue: Promise<unknown>;
  lastError: string | null;
  busyUntil: number;
  /** Tests replace the network with an in-memory server. */
  fake: ((server: SwiggyServer) => Promise<Transport>) | null;
};

const empty = (): Connection => ({ client: null, tools: null, active: 0, waiting: [] });
const createState = (): State => ({
  servers: { food: empty(), dineout: empty(), instamart: empty() },
  queue: Promise.resolve(),
  lastError: null,
  busyUntil: 0,
  fake: null,
});
const state = (): State => {
  const g = globalThis as typeof globalThis & { __swiggyMcp?: State };
  return (g.__swiggyMcp ??= createState());
};

/** Tests only: talk to an in-memory MCP server. Pass null to go back to the network. */
export function setFakeServers(fake: State["fake"]) {
  (globalThis as typeof globalThis & { __swiggyMcp?: State }).__swiggyMcp = { ...createState(), fake };
}

export function serverUrl(server: SwiggyServer): string {
  if (server === "food") return process.env.SWIGGY_MCP_FOOD_URL || "https://mcp.swiggy.com/food";
  if (server === "dineout") return process.env.SWIGGY_MCP_DINEOUT_URL || "https://mcp.swiggy.com/dineout";
  return process.env.SWIGGY_MCP_INSTAMART_URL || "https://mcp.swiggy.com/im";
}

/** Swiggy answered, and the answer was "no" (closed, out of stock, bad input). */
export class SwiggyToolError extends Error {}

const unavailable = (message: string) => new ApiError("SWIGGY_UNAVAILABLE", message, 503, { fallbackAvailable: true });
const BUSY = "Swiggy is busy. Try again in a minute.";
const LOGIN_AGAIN = "Swiggy is not connected. Log in to Swiggy again.";

async function open(server: SwiggyServer): Promise<Client> {
  const { fake, servers } = state();
  const url = serverUrl(server);
  if (!fake) {
    if (!loggedIn()) throw new UnauthorizedError(LOGIN_AGAIN);
    await refreshIfNeeded(url);
  }
  const client = new Client({ name: "campus-food-prototype", version: "0.1.0" });
  client.onclose = () => void (servers[server].client = null);
  client.onerror = () => {}; // errors reach the caller through the request that failed
  const transport = fake ? await fake(server) : new StreamableHTTPClientTransport(new URL(url), { authProvider: oauthProvider(), fetch: swiggyFetch });
  await client.connect(transport, { timeout: TIMEOUT_MS });
  try {
    const tools: Tool[] = [];
    let cursor: string | undefined;
    do {
      const page = await client.request({ method: "tools/list", params: cursor ? { cursor } : {} }, ListToolsResultSchema, { timeout: TIMEOUT_MS });
      tools.push(...page.tools);
      cursor = page.nextCursor;
    } while (cursor);
    servers[server].tools = tools.length;
    if (!fake) recordTools(server, tools);
  } catch (e) {
    await client.close().catch(() => {});
    throw e;
  }
  return client;
}

function connect(server: SwiggyServer): Promise<Client> {
  const s = state();
  const c = s.servers[server];
  if (!c.client) {
    const next = s.queue.then(() => open(server));
    s.queue = next.catch(() => {});
    c.client = next;
    next.catch(() => {
      if (c.client === next) c.client = null;
    });
  }
  return c.client;
}

/** Saves what each server offers to fixtures/swiggy/mcp-tools.json (development only), so the wrappers can be checked against it. */
function recordTools(server: SwiggyServer, tools: Tool[]) {
  if (process.env.NODE_ENV === "production") return;
  try {
    const file = path.join(/*turbopackIgnore: true*/ process.cwd(), "fixtures", "swiggy", "mcp-tools.json");
    let saved: Record<string, unknown> = {};
    try {
      saved = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      mkdirSync(path.dirname(file), { recursive: true });
    }
    saved[server] = tools.map(({ name, description, inputSchema, outputSchema, annotations }) => ({ name, description, inputSchema, outputSchema, annotations }));
    writeFileSync(file, JSON.stringify(saved, null, 2) + "\n");
  } catch (e) {
    console.warn("[swiggy-mcp] could not save the tool list", (e as Error).message);
  }
}

// The SDK uses -32001 for its own timeout and -32000 for a closed connection; Swiggy uses the same numbers for
// "login expired" and "too many requests". The message tells them apart.
const isTimeout = (e: unknown) => e instanceof McpError && e.code === -32001 && /timed out/i.test(e.message);
const isClosed = (e: unknown) => e instanceof McpError && e.code === -32000 && /connection closed/i.test(e.message);
const httpStatus = (e: unknown) => (e instanceof StreamableHTTPError ? e.code : undefined);
/** 404 means Swiggy forgot this session, so a new connection is needed. */
const isNetwork = (e: unknown) =>
  isTimeout(e) || isClosed(e) || [404, 502, 503, 504].includes(httpStatus(e) ?? 0) || (e instanceof TypeError && /fetch|network/i.test(e.message));
const isAuth = (e: unknown) =>
  e instanceof UnauthorizedError || [401, 419].includes(httpStatus(e) ?? 0) || (e instanceof McpError && e.code === -32001 && !isTimeout(e));
const isBusy = (e: unknown) => httpStatus(e) === 429 || (e instanceof McpError && e.code === -32000 && !isClosed(e));

function drop(server: SwiggyServer) {
  const c = state().servers[server];
  const old = c.client;
  c.client = null;
  old?.then((client) => client.close()).catch(() => {});
}

async function slot(c: Connection) {
  if (c.active >= MAX_PARALLEL) await new Promise<void>((resolve) => c.waiting.push(resolve));
  else c.active++;
}
function release(c: Connection) {
  const next = c.waiting.shift();
  if (next) next();
  else c.active--;
}

export async function callTool(server: SwiggyServer, name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const s = state();
  const c = s.servers[server];
  await slot(c);
  try {
    if (s.busyUntil > Date.now()) throw unavailable(BUSY);
    for (let retries = READ_TOOLS.has(name) ? 1 : 0; ; retries--) {
      const started = Date.now();
      // Names and numbers only: arguments and answers can hold addresses and phone numbers.
      const log = (ok: boolean) => console.info(JSON.stringify({ event: "swiggy_tool", server, name, ms: Date.now() - started, ok }));
      try {
        const client = await connect(server);
        const data = readToolData(await client.callTool({ name, arguments: args }, undefined, { timeout: TIMEOUT_MS }));
        s.lastError = null;
        log(true);
        return data;
      } catch (e) {
        log(false);
        if (e instanceof SwiggyToolError) throw refused(e);
        if (isNetwork(e) || isAuth(e)) drop(server);
        if (isBusy(e)) s.busyUntil = Date.now() + BUSY_PAUSE_MS;
        if (isNetwork(e) && retries > 0) continue;
        const error = isAuth(e) ? unavailable(LOGIN_AGAIN) : isBusy(e) ? unavailable(BUSY) : unavailable("Swiggy did not answer. Try again in a moment.");
        s.lastError = error.message;
        throw error;
      }
    }
  } finally {
    release(c);
  }
}

function refused(e: SwiggyToolError): ApiError {
  if (/timeout|timed out|unauthori[sz]ed|session|internal|upstream|\b50\d\b/i.test(e.message)) {
    state().lastError = "Swiggy had a problem answering.";
    return unavailable("Swiggy had a problem answering. Try again in a moment.");
  }
  return new ApiError("CONFLICT", e.message.slice(0, 200), 409);
}

/**
 * Swiggy's documented way to read a result: structuredContent first, else the JSON in the first text block.
 * Two things the docs don't say: Dineout puts the table slots in `_meta.slots`, and "nothing found" can come as an
 * empty structuredContent with a sentence. That sentence is returned as `message`.
 */
export function readToolData(raw: unknown): unknown {
  const result = raw as { _meta?: { slots?: unknown }; structuredContent?: unknown; content?: { type: string; text?: string }[]; isError?: boolean };
  const structured = asObject(result.structuredContent);
  const text = result.content?.find((b) => b.type === "text")?.text;
  let envelope: Record<string, unknown> | null = null;
  try {
    envelope = text ? asObject(JSON.parse(text)) : null;
  } catch {
    // A sentence for people, not data.
  }
  const failed = (o: Record<string, unknown> | null) => o?.success === false && o.error != null;
  if (result.isError || failed(structured) || failed(envelope)) {
    const error = structured?.error ?? envelope?.error;
    const message = asObject(error)?.message ?? (typeof error === "string" ? error : text);
    throw new SwiggyToolError(typeof message === "string" && message ? message : "Swiggy refused this request");
  }
  if (structured && Object.keys(structured).length) return result._meta?.slots ? { slots: result._meta.slots, ...structured } : structured;
  if (envelope) {
    const { data, ...rest } = envelope;
    delete rest.success;
    delete rest.message;
    return data === undefined ? rest : asObject(data) ? { ...rest, ...asObject(data) } : data;
  }
  if (structured && text) return { message: text };
  throw new SwiggyToolError("Swiggy sent an answer we can't read");
}

const asObject = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** Connects to every server, one by one. Used after login and by the status route. */
export async function connectAll(): Promise<{ connected: boolean; lastError: string | null; tools: Record<string, number> }> {
  const s = state();
  const tools: Record<string, number> = {};
  s.lastError = null;
  for (const server of SERVERS) {
    try {
      await connect(server);
      tools[server] = s.servers[server].tools ?? 0;
    } catch (e) {
      s.lastError = isAuth(e) ? LOGIN_AGAIN : `Could not connect to Swiggy ${server}.`;
      if (isAuth(e)) break;
    }
  }
  return { connected: Object.keys(tools).length === SERVERS.length, lastError: s.lastError, tools };
}

/** Closes every connection, so the next call uses the newest login. */
export const disconnect = () => SERVERS.forEach(drop);
