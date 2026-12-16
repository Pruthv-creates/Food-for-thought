/**
 * Swiggy login (OAuth 2.1 + PKCE) for live mode. Server-only.
 * The MCP SDK runs the protocol. This file stores its results: the app's registration and the tokens go to
 * `.mcp-token.json` (gitignored, owner-only), and a login in progress stays in memory for ten minutes.
 * One Swiggy account per server: every persona shares it in live mode.
 */
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { auth, UnauthorizedError, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";

const LOGIN_TTL = 10 * 60_000;
const REFRESH_BEFORE = 24 * 3_600_000;

type Stored = { redirectUrl: string; client?: OAuthClientInformationMixed; tokens?: OAuthTokens; expiresAt?: number };

const file = () => path.join(/*turbopackIgnore: true*/ process.cwd(), ".mcp-token.json");
const redirectUrl = () => process.env.SWIGGY_OAUTH_REDIRECT_URL || "http://localhost:3000/api/auth/swiggy/callback";

function read(): Stored {
  try {
    const s = JSON.parse(readFileSync(file(), "utf8")) as Stored;
    // The registration is tied to the redirect URL, so a new URL means registering and logging in again.
    if (s.redirectUrl === redirectUrl()) return s;
  } catch {
    // No file yet, or not readable: not logged in.
  }
  return { redirectUrl: redirectUrl() };
}
const save = (change: Partial<Stored>) => writeFileSync(file(), JSON.stringify({ ...read(), ...change }, null, 2), { mode: 0o600 });

const pending = () => {
  const g = globalThis as typeof globalThis & { __swiggyLogins?: Map<string, { verifier: string; expires: number }> };
  return (g.__swiggyLogins ??= new Map());
};

/**
 * Swiggy's token endpoint takes JSON. The SDK sends a form, so this converts that one request.
 * https://mcp.swiggy.com/builders/docs/start/authenticate.md
 */
export const swiggyFetch: typeof fetch = (url, init) => {
  if (!(init?.body instanceof URLSearchParams)) return fetch(url, init);
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json");
  return fetch(url, { ...init, headers, body: JSON.stringify(Object.fromEntries(init.body)) });
};

/** `login` is set only while the user is logging in. Without it, a call that needs a new login fails instead of starting one. */
class Provider implements OAuthClientProvider {
  authorizationUrl: URL | null = null;
  constructor(private readonly login?: string) {}

  get redirectUrl() {
    return redirectUrl();
  }
  get clientMetadata() {
    return {
      client_name: "Campus food prototype",
      redirect_uris: [redirectUrl()],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "mcp:tools",
    };
  }
  state() {
    if (!this.login) throw new UnauthorizedError("Swiggy login needed");
    return this.login;
  }
  clientInformation() {
    return read().client;
  }
  saveClientInformation(client: OAuthClientInformationMixed) {
    save({ client });
  }
  tokens() {
    return read().tokens;
  }
  saveTokens(tokens: OAuthTokens) {
    save({ tokens, expiresAt: Date.now() + (tokens.expires_in ?? 5 * 24 * 3600) * 1000 });
  }
  redirectToAuthorization(url: URL) {
    this.authorizationUrl = url;
  }
  saveCodeVerifier(verifier: string) {
    pending().set(this.login!, { verifier, expires: Date.now() + LOGIN_TTL });
  }
  codeVerifier() {
    return pending().get(this.login!)!.verifier;
  }
  invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier" | "discovery") {
    if (scope === "all" || scope === "client") save({ client: undefined, tokens: undefined, expiresAt: undefined });
    if (scope === "tokens") save({ tokens: undefined, expiresAt: undefined });
  }
}

export const oauthProvider = (): OAuthClientProvider => new Provider();

/** True while the saved access token is valid. Swiggy cannot refresh an expired one, so after that a new login is needed. */
export function loggedIn(): boolean {
  const s = read();
  return Boolean(s.tokens && (s.expiresAt ?? 0) > Date.now());
}

/** Renews a token that expires within a day, while Swiggy still accepts it. */
export async function refreshIfNeeded(serverUrl: string) {
  const s = read();
  if (!s.tokens?.refresh_token || (s.expiresAt ?? 0) > Date.now() + REFRESH_BEFORE) return;
  await auth(new Provider(), { serverUrl, fetchFn: swiggyFetch });
}

/** Returns Swiggy's login page and the `state` that must come back with the code. null when the saved login still works. */
export async function startLogin(serverUrl: string): Promise<{ url: string; state: string } | null> {
  for (const [key, p] of pending()) if (p.expires < Date.now()) pending().delete(key);
  if (!loggedIn()) save({ tokens: undefined, expiresAt: undefined });
  const state = randomBytes(24).toString("base64url");
  const provider = new Provider(state);
  if ((await auth(provider, { serverUrl, fetchFn: swiggyFetch })) === "AUTHORIZED") return null;
  return { url: provider.authorizationUrl!.href, state };
}

export async function finishLogin(serverUrl: string, code: string, state: string) {
  const login = pending().get(state);
  if (!login || login.expires < Date.now()) throw new UnauthorizedError("This login expired. Start again.");
  try {
    await auth(new Provider(state), { serverUrl, authorizationCode: code, fetchFn: swiggyFetch });
  } finally {
    pending().delete(state);
  }
}
