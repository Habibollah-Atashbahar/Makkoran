"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Dict, Locale } from "@/i18n";
import { api } from "@/lib/client-api";
import type { Bootstrap, User } from "@/lib/types";

interface AppCtx {
  locale: Locale;
  t: Dict;
  boot: Bootstrap;
}

const Ctx = createContext<AppCtx | null>(null);

interface AuthCtx {
  user: User | null;
  ready: boolean;
  refresh: () => Promise<void>;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
}

const Auth = createContext<AuthCtx | null>(null);

export function Providers({ locale, dict, boot, children }: { locale: Locale; dict: Dict; boot: Bootstrap; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: dict, boot }), [locale, dict, boot]);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!/(?:^|; )cg_in=1/.test(document.cookie)) {
      setUser(null);
      setReady(true);
      return;
    }
    try {
      const r = await api<{ user: User | null }>("/api/auth/me");
      setUser(r.user);
    } catch {
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load session once on mount
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", "POST");
    } finally {
      setUser(null);
    }
  }, []);

  const auth = useMemo(() => ({ user, ready, refresh, setUser, logout }), [user, ready, refresh, logout]);

  return (
    <Ctx.Provider value={value}>
      <Auth.Provider value={auth}>{children}</Auth.Provider>
    </Ctx.Provider>
  );
}

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside Providers");
  return c;
}

export function useAuth(): AuthCtx {
  const c = useContext(Auth);
  if (!c) throw new Error("useAuth outside Providers");
  return c;
}

/** Translate an API error code to a user-friendly message. */
export function useErrorText() {
  const { t } = useApp();
  return (e: unknown): string => {
    const code = (e as { message?: string })?.message ?? "";
    const map = t.auth.errors as Record<string, string>;
    if (map[code]) return map[code];
    if ((e as { status?: number })?.status === 429) return map.too_many_requests;
    if (code.startsWith("invalid_field:")) return `${t.common.error} (${code.split(":")[1]})`;
    return code && code !== "error" && code !== "internal_error" ? `${t.common.error} (${code})` : t.common.error;
  };
}
