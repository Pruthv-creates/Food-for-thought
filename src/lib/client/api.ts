"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { z } from "zod";
import { apiResponse, Persona, type ApiResponse } from "@/contracts/common";
import { getMockResponse, isMockEnabled } from "./mocks";

export const PERSONA_STORAGE_KEY = "persona";
export const DEFAULT_PERSONA: Persona = "riya";

/**
 * Typed error thrown by `apiGet`, `apiPost`, and `apiPatch` when an API call fails.
 */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: string, message: string, status = 500, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

type PersonaListener = (persona: Persona) => void;
const personaListeners = new Set<PersonaListener>();

/** Reads the active demo persona from localStorage (defaults to `"riya"`). */
export function getActivePersona(): Persona {
  if (typeof window === "undefined") return DEFAULT_PERSONA;
  try {
    const raw = window.localStorage.getItem(PERSONA_STORAGE_KEY)?.trim().toLowerCase();
    const parsed = Persona.safeParse(raw);
    return parsed.success ? parsed.data : DEFAULT_PERSONA;
  } catch {
    return DEFAULT_PERSONA;
  }
}

/** Persists the active demo persona to localStorage and notifies subscribed hooks. */
export function setActivePersona(persona: Persona): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PERSONA_STORAGE_KEY, persona);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
  personaListeners.forEach((listener) => listener(persona));
}

/** Subscribes to persona changes triggered via `setActivePersona`. */
export function subscribePersona(listener: PersonaListener): () => void {
  personaListeners.add(listener);
  return () => {
    personaListeners.delete(listener);
  };
}

/** SSR-safe React hook returning the active demo persona. */
export function useActivePersona(): Persona {
  return useSyncExternalStore(
    subscribePersona,
    getActivePersona,
    () => DEFAULT_PERSONA,
  );
}

export interface ApiRequestOptions {
  headers?: HeadersInit;
  signal?: AbortSignal;
  /** Override mock behavior for this call (`false` forces network). */
  mock?: boolean;
}

async function requestEnvelope<T>(
  method: "GET" | "POST" | "PATCH",
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  const persona = getActivePersona();

  const shouldMock =
    options?.mock === true || (options?.mock !== false && isMockEnabled(path));
  if (shouldMock) {
    const mocked = getMockResponse(method, path, persona, body);
    if (mocked) {
      const parsedMock = apiResponse(schema).safeParse(mocked);
      if (parsedMock.success && parsedMock.data.ok) {
        return parsedMock.data.data;
      }
    }
  }

  let res: Response;
  try {
    const headers = new Headers(options?.headers);
    headers.set("x-persona", persona);
    if (body !== undefined && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }

    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: options?.signal,
    });
  } catch (err) {
    throw new ApiError(
      "NETWORK_ERROR",
      err instanceof Error ? err.message : "Network request failed",
      0,
    );
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new ApiError(
      "INVALID_RESPONSE",
      `Unexpected non-JSON response (${res.status})`,
      res.status,
    );
  }

  const parsed = apiResponse(schema).safeParse(json) as
    | { success: true; data: ApiResponse<T> }
    | { success: false; error: z.ZodError };

  if (!parsed.success) {
    throw new ApiError(
      "SCHEMA_MISMATCH",
      "Response did not match expected API contract",
      res.status,
      parsed.error.flatten(),
    );
  }

  if (!parsed.data.ok) {
    throw new ApiError(
      parsed.data.error.code,
      parsed.data.error.message,
      res.status || 400,
      parsed.data.error.details,
    );
  }

  return parsed.data.data;
}

/** Typed GET helper with `x-persona` header and zod envelope validation. */
export function apiGet<T>(
  path: string,
  schema: z.ZodType<T>,
  options?: ApiRequestOptions,
): Promise<T> {
  return requestEnvelope("GET", path, schema, undefined, options);
}

/** Typed POST helper with `x-persona` header and zod envelope validation. */
export function apiPost<T>(
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return requestEnvelope("POST", path, schema, body, options);
}

/** Typed PATCH helper with `x-persona` header and zod envelope validation. */
export function apiPatch<T>(
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return requestEnvelope("PATCH", path, schema, body, options);
}

/**
 * GET that answers with mock data while the endpoint does not exist yet (404).
 * Set NEXT_PUBLIC_USE_MOCKS=false to see the 404 instead.
 */
export async function apiGetOrMock<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const persona = getActivePersona();
  try {
    return await apiGet(path, schema);
  } catch (err) {
    const missing = err instanceof ApiError && err.status === 404;
    const fallback = missing && process.env.NEXT_PUBLIC_USE_MOCKS !== "false" ? getMockResponse("GET", path, persona) : null;
    if (!fallback) throw err;
    return schema.parse(fallback.data);
  }
}

/** Every entry belongs to one persona, so a switch can never show someone else's data. */
interface CacheEntry {
  data?: unknown;
  error?: Error;
}

const apiCache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<void>>();
const cacheListeners = new Set<() => void>();
const mounted = new Set<{ key: string; reload: () => void }>();

const cacheKeyOf = (key: string, persona = getActivePersona()) => `${persona}|${key}`;

function writeCache(cacheKey: string, entry: CacheEntry) {
  apiCache.set(cacheKey, entry);
  cacheListeners.forEach((listener) => listener());
}

function subscribeCache(listener: () => void): () => void {
  cacheListeners.add(listener);
  return () => {
    cacheListeners.delete(listener);
  };
}

/** Puts data you already have (for example a PATCH answer) into every `useApi(key)` of the active persona. */
export function setApiData<T>(key: string, data: T): void {
  writeCache(cacheKeyOf(key), { data });
}

/** Forgets cached data (one key, or all) and reloads the `useApi` hooks that are on screen. */
export function invalidateApiCache(key?: string): void {
  for (const cacheKey of [...apiCache.keys()]) {
    if (!key || cacheKey.endsWith(`|${key}`)) apiCache.delete(cacheKey);
  }
  mounted.forEach((hook) => {
    if (!key || hook.key === key) hook.reload();
  });
}

export interface UseApiOptions {
  enabled?: boolean;
  revalidateOnFocus?: boolean;
}

export interface UseApiResult<T> {
  data: T | undefined;
  error: ApiError | Error | undefined;
  isLoading: boolean;
  isValidating: boolean;
  refresh: () => Promise<void>;
  mutate: (next: T) => void;
}

/**
 * Lightweight data-fetching hook with in-memory cache and focus revalidation.
 * The cache is kept per persona, so `key` does not need the persona in it, and switching persona reloads.
 */
export function useApi<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options?: UseApiOptions,
): UseApiResult<T> {
  const enabled = options?.enabled ?? true;
  const revalidateOnFocus = options?.revalidateOnFocus ?? true;
  const persona = useActivePersona();
  const cacheKey = key && enabled ? cacheKeyOf(key, persona) : null;

  const entry = useSyncExternalStore(
    subscribeCache,
    () => (cacheKey ? apiCache.get(cacheKey) : undefined),
    () => undefined,
  );
  const [isValidating, setIsValidating] = useState(false);

  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const load = useCallback((): Promise<void> => {
    if (!cacheKey) return Promise.resolve();
    const running = inFlight.get(cacheKey);
    if (running) return running;
    const request = fetcherRef
      .current()
      .then(
        (data) => writeCache(cacheKey, { data }),
        (err: unknown) =>
          writeCache(cacheKey, {
            data: apiCache.get(cacheKey)?.data,
            error: err instanceof Error ? err : new Error("Request failed"),
          }),
      )
      .finally(() => inFlight.delete(cacheKey));
    inFlight.set(cacheKey, request);
    return request;
  }, [cacheKey]);

  useEffect(() => {
    void load();
    if (!key) return;
    const hook = { key, reload: () => void load() };
    mounted.add(hook);
    return () => {
      mounted.delete(hook);
    };
  }, [key, load]);

  useEffect(() => {
    if (!revalidateOnFocus) return;
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [revalidateOnFocus, load]);

  const refresh = useCallback(async () => {
    setIsValidating(true);
    await load();
    setIsValidating(false);
  }, [load]);

  const mutate = useCallback(
    (next: T) => {
      if (cacheKey) writeCache(cacheKey, { data: next });
    },
    [cacheKey],
  );

  return {
    data: entry?.data as T | undefined,
    error: entry?.error,
    isLoading: Boolean(cacheKey) && !entry,
    isValidating,
    refresh,
    mutate,
  };
}
