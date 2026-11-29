import { storage } from "@/src/utils/storage";

const BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;
export const TOKEN_KEY = "auth_token";
export const GAME_URL = `${BASE}/game/`;

export type Profile = {
  id: string; email: string; name: string; coins: number; xp: number; level: number;
  xp_in_level: number; xp_per_level: number; unlocked_stage: number; mission_completed: boolean;
  runs_played: number; hero: { id: string; name: string; power: number; energy: number };
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await storage.secureGet(TOKEN_KEY, null);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: opts.method ?? "GET",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "No connection. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = (data as any).detail;
    throw new ApiError(res.status, typeof d === "string" ? d : Array.isArray(d) ? d[0]?.msg ?? "Invalid input" : "Request failed");
  }
  return data as T;
}
