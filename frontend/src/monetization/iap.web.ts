/**
 * Web build: Google Play Billing is Android-only. In development, "test purchases" send a
 * `test-…` token that the server accepts only when IAP_TEST_MODE=1, so the store flow can be
 * exercised on desktop. Production web builds show the store as Android-only.
 */
import { api, Profile } from "@/src/api";

export type BuyResult =
  | { status: "ok"; profile: Profile; coins: number }
  | { status: "pending" | "cancelled" | "error"; message: string };

export function storeAvailable(): boolean {
  return __DEV__;
}

export function onStoreProfile(_fn: (p: Profile) => void): () => void {
  return () => undefined;
}

export async function initStore(): Promise<boolean> {
  return __DEV__;
}

export async function loadPrices(ids: string[]): Promise<Record<string, string>> {
  return __DEV__ ? Object.fromEntries(ids.map((id) => [id, "TEST"])) : {};
}

export async function buy(productId: string, _accountId: string): Promise<BuyResult> {
  if (!__DEV__) return { status: "error", message: "Purchases are available in the Android app" };
  try {
    const token = `test-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const r = await api<{ status: string; coins_granted: number; profile: Profile }>("/iap/verify", { method: "POST", body: { product_id: productId, purchase_token: token } });
    return { status: "ok", profile: r.profile, coins: r.coins_granted };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "Test purchase failed" };
  }
}

export async function restore(): Promise<number> {
  return 0;
}
