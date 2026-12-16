import { NextResponse } from "next/server";
import { ApiError, withErrors } from "@/lib/api/respond";
import { swiggyMode } from "@/lib/swiggy/gateway";
import { serverUrl } from "@/lib/swiggy/mcp/client";
import { startLogin } from "@/lib/swiggy/mcp/oauth";
import { STATE_COOKIE } from "../cookie";

/** Open in a browser: sends you to Swiggy to log in with phone and OTP. Live mode only. */
export const GET = withErrors(async (req: Request) => {
  const here = new URL(req.url);
  if (swiggyMode() !== "live") throw new ApiError("BAD_REQUEST", "Set SWIGGY_MODE=live in .env.local and restart first.");
  const login = await startLogin(serverUrl("food")).catch((e) => {
    console.error("[swiggy-mcp] login could not start:", (e as Error).message);
    throw new ApiError("SWIGGY_UNAVAILABLE", "Could not reach Swiggy to log in. Try again in a moment.", 503, { fallbackAvailable: true });
  });
  if (!login) return NextResponse.redirect(new URL("/ops?swiggy=connected", here));
  const res = NextResponse.redirect(login.url);
  res.cookies.set(STATE_COOKIE, login.state, { httpOnly: true, sameSite: "lax", secure: here.protocol === "https:", path: "/api/auth/swiggy", maxAge: 600 });
  return res;
});
