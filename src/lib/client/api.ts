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
  apiCache.clear();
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

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const apiCache = new Map<string, CacheEntry<unknown>>();

/** Clears the in-memory `useApi` cache (or a single key). */
export function invalidateApiCache(key?: string): void {
  if (key) {
    apiCache.delete(key);
  } else {
    apiCache.clear();
  }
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
 * Lightweight data-fetching hook with in-memory cache, focus revalidation,
 * and automatic refresh when the active persona changes.
 */
export function useApi<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options?: UseApiOptions,
): UseApiResult<T> {
  const enabled = options?.enabled ?? true;
  const revalidateOnFocus = options?.revalidateOnFocus ?? true;

  const cached = key ? (apiCache.get(key) as CacheEntry<T> | undefined) : undefined;
  const [data, setData] = useState<T | undefined>(cached?.data);
  const [error, setError] = useState<ApiError | Error | undefined>(undefined);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(key && enabled && !cached));
  const [isValidating, setIsValidating] = useState<boolean>(false);

  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const run = useCallback(async () => {
    if (!key || !enabled) return;
    const hasCached = apiCache.has(key);
    if (!hasCached) setIsLoading(true);
    setIsValidating(true);

    try {
      const next = await fetcherRef.current();
      apiCache.set(key, { data: next, updatedAt: Date.now() });
      setData(next);
      setError(undefined);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Request failed"));
    } finally {
      setIsLoading(false);
      setIsValidating(false);
    }
  }, [key, enabled]);

  useEffect(() => {
    if (!key || !enabled) return;
    let cancelled = false;
    fetcherRef
      .current()
      .then((next) => {
        if (cancelled) return;
        apiCache.set(key, { data: next, updatedAt: Date.now() });
        setData(next);
        setError(undefined);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err : new Error("Request failed"));
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
          setIsValidating(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, enabled]);

  useEffect(() => {
    if (!revalidateOnFocus || !key || !enabled) return;
    const onFocus = () => {
      void run();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [revalidateOnFocus, key, enabled, run]);

  useEffect(() => {
    return subscribePersona(() => {
      if (key && enabled) {
        void run();
      }
    });
  }, [key, enabled, run]);

  const mutate = useCallback(
    (next: T) => {
      if (key) {
        apiCache.set(key, { data: next, updatedAt: Date.now() });
      }
      setData(next);
    },
    [key],
  );

  return { data, error, isLoading, isValidating, refresh: run, mutate };
}
