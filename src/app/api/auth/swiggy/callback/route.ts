import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api/respond";
import { connectAll, disconnect, serverUrl } from "@/lib/swiggy/mcp/client";
import { finishLogin } from "@/lib/swiggy/mcp/oauth";
import { STATE_COOKIE } from "../cookie";

/** Swiggy sends the browser back here after login. The tokens stay on the server. */
export const GET = withErrors(async (req: Request) => {
  const here = new URL(req.url);
  const code = here.searchParams.get("code");
  const state = here.searchParams.get("state");
  const cookie = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${STATE_COOKIE}=`));
  const expected = cookie?.slice(STATE_COOKIE.length + 1);
  let outcome = "failed";
  if (code && state && state === expected) {
    try {
      await finishLogin(serverUrl("food"), code, state);
      disconnect();
      await connectAll();
      outcome = "connected";
    } catch (e) {
      console.error("[swiggy-mcp] login failed:", (e as Error).message);
    }
  }
  const res = NextResponse.redirect(new URL(`/ops?swiggy=${outcome}`, here));
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth/swiggy" });
  return res;
});
