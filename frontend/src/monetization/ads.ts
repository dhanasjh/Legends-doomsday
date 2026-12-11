/**
 * Rewarded + interstitial ads (Google AdMob). Native implementation; web uses ads.web.ts.
 * Ad unit ids come from EXPO_PUBLIC_ADMOB_* env vars and default to Google's official test units,
 * so development builds never show (or bill) real ads.
 */
import mobileAds, {
  AdEventType, AdsConsent, InterstitialAd, MaxAdContentRating, RewardedAd, RewardedAdEventType, TestIds,
} from "react-native-google-mobile-ads";

import { storage } from "@/src/utils/storage";

export type RewardedResult = "earned" | "dismissed" | "unavailable";

const REWARDED_ID = process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID?.trim() || TestIds.REWARDED;
const INTERSTITIAL_ID = process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID?.trim() || TestIds.INTERSTITIAL;

let ready: Promise<void> | null = null;

export function adsAvailable(): boolean {
  return true;
}

/** Consent (UMP/GDPR) first, then SDK init. Safe to call many times. */
export function initAds(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      try {
        const info = await AdsConsent.requestInfoUpdate();
        if (info.isConsentFormAvailable) await AdsConsent.loadAndShowConsentFormIfRequired();
      } catch {
        // consent service unreachable: the SDK falls back to non-personalised requests
      }
      await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.T });
      await mobileAds().initialize();
    })().catch(() => undefined);
  }
  return ready;
}

/** Shows one rewarded video. `customData` is the server's reward token (AdMob SSV). */
export async function showRewarded(opts: { userId: string; customData: string }): Promise<RewardedResult> {
  await initAds();
  return new Promise<RewardedResult>((resolve) => {
    const ad = RewardedAd.createForAdRequest(REWARDED_ID, {
      serverSideVerificationOptions: { userId: opts.userId, customData: opts.customData },
    });
    let earned = false;
    let done = false;
    const subs: (() => void)[] = [];
    const finish = (r: RewardedResult) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      subs.forEach((u) => u());
      resolve(r);
    };
    subs.push(
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => { ad.show().catch(() => finish("unavailable")); }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { earned = true; }),
      ad.addAdEventListener(AdEventType.CLOSED, () => finish(earned ? "earned" : "dismissed")),
      ad.addAdEventListener(AdEventType.ERROR, () => finish("unavailable")),
    );
    const timer = setTimeout(() => { if (!ad.loaded) finish("unavailable"); }, 15000);
    ad.load();
  });
}

type InterState = { n: number; last: number; total: number };
const INTER_KEY = "ads_interstitial_v1";
const INTER_EVERY = 3;          // at most one interstitial per 3 finished runs
const INTER_GAP_MS = 180_000;   // and never twice within 3 minutes
const INTER_GRACE = 3;          // brand-new players see none in their first runs

/** Called when a run ends and the player leaves the result screen. */
export async function maybeShowInterstitial(noAds: boolean): Promise<void> {
  if (noAds) return;
  let st: InterState = { n: 0, last: 0, total: 0 };
  try { st = { ...st, ...JSON.parse((await storage.getItem<string>(INTER_KEY, "{}")) ?? "{}") }; } catch { /* fresh state */ }
  st.n += 1;
  st.total += 1;
  const now = Date.now();
  if (st.total <= INTER_GRACE || st.n < INTER_EVERY || now - st.last < INTER_GAP_MS) {
    await storage.setItem(INTER_KEY, JSON.stringify(st));
    return;
  }
  await initAds();
  const shown = await new Promise<boolean>((resolve) => {
    const ad = InterstitialAd.createForAdRequest(INTERSTITIAL_ID);
    let done = false;
    const subs: (() => void)[] = [];
    const finish = (v: boolean) => { if (done) return; done = true; clearTimeout(timer); subs.forEach((u) => u()); resolve(v); };
    subs.push(
      ad.addAdEventListener(AdEventType.LOADED, () => { ad.show().catch(() => finish(false)); }),
      ad.addAdEventListener(AdEventType.CLOSED, () => finish(true)),
      ad.addAdEventListener(AdEventType.ERROR, () => finish(false)),
    );
    const timer = setTimeout(() => { if (!ad.loaded) finish(false); }, 5000);
    ad.load();
  });
  if (shown) { st.n = 0; st.last = now; }
  await storage.setItem(INTER_KEY, JSON.stringify(st));
}
