import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api, ApiError, Profile, TOKEN_KEY } from "@/src/api";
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setUser(await api<Profile>("/auth/me"));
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

  const finish = async (r: { access_token: string; user: Profile }) => {
    await storage.secureSet(TOKEN_KEY, r.access_token);
    setUser(r.user);
  };

  const value = useMemo<AuthCtx>(() => ({
    user, loading, refresh, setUser,
    login: async (email, password) => finish(await api("/auth/login", { method: "POST", body: { email, password } })),
    register: async (name, email, password) => finish(await api("/auth/register", { method: "POST", body: { name, email, password } })),
    logout: async () => { await storage.secureRemove(TOKEN_KEY); setUser(null); },
  }), [user, loading, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}
