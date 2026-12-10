import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api, ApiError, isProfile, isRecord, Profile, TOKEN_KEY } from "@/src/api";
import { storage } from "@/src/utils/storage";

type AuthCtx = {
  user: Profile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (p: Profile) => void;
};

const Ctx = createContext<AuthCtx | null>(null);

type AuthResponse = { access_token: string; user: Profile };

function isAuthResponse(value: unknown): value is AuthResponse {
  return isRecord(value) &&
    typeof value.access_token === "string" &&
    value.access_token.trim().length > 0 &&
    isProfile(value.user);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const profile = await api<unknown>("/auth/me");
      if (!isProfile(profile)) {
        throw new ApiError(200, "The server returned an invalid profile. Please sign in again.");
      }
      setUser(profile);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { await storage.secureRemove(TOKEN_KEY); setUser(null); }
    }
  }, []);

  useEffect(() => {
    (async () => {
      const token = await storage.secureGet(TOKEN_KEY, null);
      if (token) await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const finish = async (value: unknown) => {
    if (!isAuthResponse(value)) {
      throw new Error("The server returned an invalid authentication response. Please try again.");
    }
    if (!await storage.secureSet(TOKEN_KEY, value.access_token)) {
      throw new Error("Unable to save your session securely. Please try again.");
    }
    setUser(value.user);
  };

  const value = useMemo<AuthCtx>(() => ({
    user, loading, refresh, setUser,
    login: async (email, password) => finish(await api<unknown>("/auth/login", { method: "POST", body: { email, password } })),
    register: async (name, email, password) => finish(await api<unknown>("/auth/register", { method: "POST", body: { name, email, password } })),
    logout: async () => { await storage.secureRemove(TOKEN_KEY); setUser(null); },
  }), [user, loading, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}
