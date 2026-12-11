/**
 * Web build: AdMob has no web SDK. In development a confirm() dialog simulates a rewarded video
 * so the reward flows can be exercised on desktop; production web builds show no ads.
 */
export type RewardedResult = "earned" | "dismissed" | "unavailable";

export function adsAvailable(): boolean {
  return __DEV__;
}

export async function initAds(): Promise<void> {}

export async function showRewarded(_opts: { userId: string; customData: string }): Promise<RewardedResult> {
  if (!__DEV__) return "unavailable";
  const w = globalThis as { confirm?: (m: string) => boolean };
  const ok = w.confirm ? w.confirm("[Development] Simulated rewarded video.\n\nOK = watched to the end · Cancel = skipped") : true;
  return ok ? "earned" : "dismissed";
}

export async function maybeShowInterstitial(_noAds: boolean): Promise<void> {}
