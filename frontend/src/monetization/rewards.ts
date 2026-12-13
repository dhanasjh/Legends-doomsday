/** Rewarded-video flow shared by the Store and the game: reserve on the server, show, then confirm. */
import { api, Profile } from "@/src/api";

import { showRewarded } from "./ads";

export type AdReward = { ok: true; coins: number; profile: Profile; segment?: number | null } | { ok: false; message: string };
type Intent = { token: string; coins: number; user_id: string };
type Claim = { status: string; coins_earned?: number; profile?: Profile; segment?: number | null };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function watchForReward(placement: "double" | "coins" | "spin", runId?: string): Promise<AdReward> {
  let intent: Intent;
  try {
    intent = await api<Intent>("/ads/intent", { method: "POST", body: { placement, run_id: runId } });
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Bonus videos are unavailable" };
  }
  const shown = await showRewarded({ userId: intent.user_id, customData: intent.token });
  if (shown === "dismissed") return { ok: false, message: "Watch the whole video to get the reward." };
  if (shown === "unavailable") return { ok: false, message: "No video available right now. Please try again later." };
  // AdMob's signed callback usually lands within a few seconds of the video closing.
  for (let i = 0; i < 7; i++) {
    try {
      const r = await api<Claim>("/ads/claim", { method: "POST", body: { token: intent.token } });
      if (r.status === "ok" && r.profile) return { ok: true, coins: r.coins_earned ?? intent.coins, profile: r.profile, segment: r.segment };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : "Could not confirm the reward" };
    }
    await sleep(800 + i * 700);
  }
  return { ok: false, message: "Your reward is being verified and will appear in your wallet shortly." };
}
