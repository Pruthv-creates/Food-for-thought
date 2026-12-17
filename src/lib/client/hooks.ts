"use client";

import { UserProfile, WalletSummary } from "@/contracts/engine";
import { apiGetOrMock, useApi } from "./api";

/** The active persona's profile. */
export const useProfile = () => useApi("me", () => apiGetOrMock("/api/me", UserProfile));

/** The active persona's wallet. */
export const useWallet = () => useApi("wallet", () => apiGetOrMock("/api/wallet", WalletSummary));
