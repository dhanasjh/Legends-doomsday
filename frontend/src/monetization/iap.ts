/**
 * In-app purchases via Google Play Billing (expo-iap). Native implementation; web uses iap.web.ts.
 * The app never grants anything itself: every purchase token is sent to /iap/verify, the server
 * checks it with Google Play and grants coins/suits/no-ads, and only then is the transaction finished.
 */
import {
  ErrorCode, fetchProducts, finishTransaction, getAvailablePurchases, initConnection,
  purchaseErrorListener, purchaseUpdatedListener, requestPurchase, type Purchase,
} from "expo-iap";

import { api, Profile } from "@/src/api";

export type BuyResult =
  | { status: "ok"; profile: Profile; coins: number }
  | { status: "pending" | "cancelled" | "error"; message: string };

type VerifyOut = { status: string; consumable: boolean; coins_granted: number; profile: Profile };

let conn: Promise<boolean> | null = null;
const waiters = new Map<string, (r: BuyResult) => void>();
const profileListeners = new Set<(p: Profile) => void>();

export function storeAvailable(): boolean {
  return true;
}

export function onStoreProfile(fn: (p: Profile) => void): () => void {
  profileListeners.add(fn);
  return () => { profileListeners.delete(fn); };
}

async function verifyAndFinish(p: Purchase): Promise<BuyResult> {
  if (p.purchaseState === "pending") return { status: "pending", message: "Payment is pending. Your items arrive as soon as it completes." };
  const token = p.purchaseToken;
  if (!token) return { status: "error", message: "The store did not return a purchase token" };
  try {
    const r = await api<VerifyOut>("/iap/verify", { method: "POST", body: { product_id: p.productId, purchase_token: token } });
    if (r.status === "pending") return { status: "pending", message: "Payment is pending. Your items arrive as soon as it completes." };
    await finishTransaction({ purchase: p, isConsumable: r.consumable });
    profileListeners.forEach((l) => l(r.profile));
    return { status: "ok", profile: r.profile, coins: r.coins_granted };
  } catch (e) {
    // leave the transaction unfinished: Play keeps it, and restore() or the next launch retries
    return { status: "error", message: e instanceof Error ? e.message : "Could not verify the purchase" };
  }
}

export function initStore(): Promise<boolean> {
  if (!conn) {
    conn = (async () => {
      const ok = await initConnection();
      purchaseUpdatedListener((p) => {
        void verifyAndFinish(p).then((res) => {
          const w = waiters.get(p.productId);
          if (w) { waiters.delete(p.productId); w(res); }
        });
      });
      purchaseErrorListener((err) => {
        const cancelled = err.code === ErrorCode.UserCancelled;
        const res: BuyResult = { status: cancelled ? "cancelled" : "error", message: cancelled ? "Purchase cancelled" : err.message || "Purchase failed" };
        const ids = err.productId ? [err.productId] : [...waiters.keys()];
        ids.forEach((id) => { const w = waiters.get(id); if (w) { waiters.delete(id); w(res); } });
      });
      // finish anything verified-but-unfinished from a previous session (e.g. app closed mid-purchase)
      void restore().catch(() => undefined);
      return !!ok;
    })().catch(() => { conn = null; return false; });
  }
  return conn;
}

/** Localised prices from Google Play, keyed by product id. Missing ids are not set up in Play Console yet. */
export async function loadPrices(ids: string[]): Promise<Record<string, string>> {
  if (!(await initStore())) return {};
  const products = (await fetchProducts({ skus: ids, type: "in-app" })) ?? [];
  const out: Record<string, string> = {};
  for (const p of products as { id: string; displayPrice: string }[]) out[p.id] = p.displayPrice;
  return out;
}

export async function buy(productId: string, accountId: string): Promise<BuyResult> {
  if (!(await initStore())) return { status: "error", message: "Google Play is not available on this device" };
  return new Promise<BuyResult>((resolve) => {
    waiters.set(productId, resolve);
    requestPurchase({ request: { google: { skus: [productId], obfuscatedAccountId: accountId } }, type: "in-app" })
      .catch((e: unknown) => {
        if (!waiters.has(productId)) return;
        waiters.delete(productId);
        resolve({ status: "error", message: e instanceof Error ? e.message : "Purchase failed" });
      });
  });
}

/** Re-verifies owned / unfinished purchases (server is idempotent). Returns how many were confirmed. */
export async function restore(): Promise<number> {
  const purchases = await getAvailablePurchases();
  let n = 0;
  for (const p of purchases) if ((await verifyAndFinish(p)).status === "ok") n += 1;
  return n;
}
