import { storage } from "@/src/utils/storage";

const BACKEND_URL_ERROR =
  "Backend URL is not configured. Set EXPO_PUBLIC_BACKEND_URL to an absolute HTTP or HTTPS URL.";

export const TOKEN_KEY = "auth_token";

export type SuitPalette = Record<string, string>;

export type Profile = {
  id: string; email: string; name: string; coins: number; xp: number; level: number;
  xp_in_level: number; xp_per_level: number; unlocked_stage: number; mission_completed: boolean;
  runs_played: number; hero: { id: string; name: string; power: number; energy: number };
  suit?: string; suit_name?: string; suit_palette?: SuitPalette; suits_owned?: string[];
  stage_stars?: Record<string, number>; best_wave?: number; kills_total?: number;
  achievements?: string[]; daily_available?: boolean; spin_available?: boolean; no_ads?: boolean; store_account?: string;
};

export type AchievementGrant = { id: string; name: string; coins: number; unlocks_suit: string | null };
export type Rewards = { level_ups: number[]; new_achievements: AchievementGrant[]; profile: Profile };
export type DailyState = { available: boolean; day: number; reward: number; ladder: number[]; claims: number };
export type Suit = {
  id: string; name: string; tagline: string; price: number; palette: SuitPalette;
  owned: boolean; unlock: string | null; unlock_name: string | null; product?: string | null;
};
export type StoreProduct = {
  id: string; name: string; desc: string; consumable: boolean; coins: number; badge: string;
  suit: string | null; suit_palette: SuitPalette | null; no_ads: boolean; owned: boolean;
};
export type StoreState = {
  products: StoreProduct[]; no_ads: boolean; store_account: string;
  ads: { daily_cap: number; used_today: number; free_coins: number; free_left: number };
};
export type ChallengeItem = {
  id: string; name: string; desc: string; icon: string; target: number; progress: number;
  coins: number; xp: number; complete: boolean; claimed: boolean;
};
export type ChallengeBoard = {
  daily: { period: string; resets_in: number; items: ChallengeItem[]; sweep: { coins: number; xp: number; complete: boolean; claimed: boolean } };
  weekly: { period: string; resets_in: number; items: ChallengeItem[] };
  claimable: number;
};
export type SpinState = { wheel: { coins: number; label: string }[]; free_available: boolean; ad_spins_left: number; ad_spins_daily: number };
export type Achievement = { id: string; name: string; desc: string; coins: number; icon: string; earned: boolean };

export function totalStars(p: Profile | null | undefined): number {
  return Object.values(p?.stage_stars ?? {}).reduce((a, b) => a + b, 0);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isProfile(value: unknown): value is Profile {
  if (!isRecord(value) || !isRecord(value.hero)) return false;

  const hero = value.hero;
  return isNonEmptyString(value.id) &&
    isNonEmptyString(value.email) &&
    isNonEmptyString(value.name) &&
    isFiniteNumber(value.coins) &&
    isFiniteNumber(value.xp) &&
    isFiniteNumber(value.level) &&
    isFiniteNumber(value.xp_in_level) &&
    isFiniteNumber(value.xp_per_level) &&
    isFiniteNumber(value.unlocked_stage) &&
    typeof value.mission_completed === "boolean" &&
    isFiniteNumber(value.runs_played) &&
    isNonEmptyString(hero.id) &&
    isNonEmptyString(hero.name) &&
    isFiniteNumber(hero.power) &&
    isFiniteNumber(hero.energy);
}

function getApiBase(): string {
  const configuredUrl = process.env.EXPO_PUBLIC_BACKEND_URL?.trim();
  if (!configuredUrl) throw new ApiError(0, BACKEND_URL_ERROR);

  let url: URL;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw new ApiError(0, BACKEND_URL_ERROR);
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new ApiError(0, BACKEND_URL_ERROR);
  }

  const path = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${path}/api`;
}

export function getGameUrl(): string {
  return `${getApiBase()}/game/`;
}

// The free server sleeps when idle and needs up to ~60 s to wake. Until it is up, requests either fail
// to connect or get a 502/503/504 page from the host, so those are retried within this budget.
const WAKE_BUDGET_MS = 75_000;
const RETRY_STATUSES = new Set([502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fire-and-forget ping so a sleeping server starts waking while the player is still on the first screen. */
export function warmUpServer(): void {
  try {
    const origin = getApiBase().replace(/\/api$/, "");
    void fetch(`${origin}/health`).catch(() => undefined);
  } catch {
    // no backend URL configured: nothing to warm up
  }
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const base = getApiBase();
  const token = await storage.secureGet(TOKEN_KEY, null);
  const started = Date.now();
  let res: Response | null = null;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(`${base}${path}`, {
        method: opts.method ?? "GET",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      });
      const ct = res.headers.get("content-type") ?? "";
      // The host's own "waking up" error pages are not JSON; real API errors are, and are never retried.
      if (!(RETRY_STATUSES.has(res.status) && !ct.includes("json"))) break;
    } catch {
      res = null;
    }
    if (Date.now() - started > WAKE_BUDGET_MS) break;
    await sleep(Math.min(2000 * (attempt + 1), 8000));
  }
  if (!res) throw new ApiError(0, "No connection. Check your internet and try again.");

  const contentType = res.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json" && !contentType?.endsWith("+json")) {
    if (res.ok) {
      throw new ApiError(res.status, "The server returned a non-JSON response. Check the backend URL.");
    }
    throw new ApiError(res.status, `Request failed (${res.status})`);
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    if (res.ok) throw new ApiError(res.status, "The server returned invalid JSON. Please try again.");
    throw new ApiError(res.status, `Request failed (${res.status})`);
  }

  if (!res.ok) {
    const detail = isRecord(data) ? data.detail : undefined;
    const firstDetail = Array.isArray(detail) ? detail[0] : undefined;
    const message = typeof detail === "string"
      ? detail
      : isRecord(firstDetail) && typeof firstDetail.msg === "string"
        ? firstDetail.msg
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }

  if (!isRecord(data) || Object.keys(data).length === 0) {
    throw new ApiError(res.status, "The server returned an invalid API response.");
  }

  return data as T;
}
