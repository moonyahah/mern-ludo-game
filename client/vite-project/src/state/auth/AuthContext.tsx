import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../api.ts";
import type { AuthUser } from "./types.ts";

type AuthContextValue = {
  loading: boolean;
  user: AuthUser | null;
  login: (args: { username: string; password: string }) => Promise<{ ok: true } | { ok: false; error: string }>;
  signup: (args: {
    username: string;
    password: string;
    dob: string;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);

  async function refresh() {
    setLoading(true);
    try {
      const { res, data } = await apiFetch("/api/auth/me", { method: "GET" });
      if (!res.ok) {
        setUser(null);
        return;
      }
      setUser((data as any).user as AuthUser);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    return {
      loading,
      user,
      refresh,
      login: async ({ username, password }) => {
        try {
          const { res, data } = await apiFetch("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ username, password }),
          });
          if (!res.ok) return { ok: false, error: (data as any)?.error ?? "Login failed" };
          setUser((data as any).user as AuthUser);
          return { ok: true };
        } catch (err: any) {
          const msg =
            err?.name === "AbortError"
              ? "Login timed out. Is the backend running on http://localhost:8000 ?"
              : "Network error. Is the backend running on http://localhost:8000 ?";
          return { ok: false, error: msg };
        }
      },
      signup: async ({ username, password, dob }) => {
        try {
          const { res, data } = await apiFetch("/api/auth/signup", {
            method: "POST",
            body: JSON.stringify({ username, password, dob }),
          });
          if (!res.ok) return { ok: false, error: (data as any)?.error ?? "Signup failed" };
          setUser((data as any).user as AuthUser);
          return { ok: true };
        } catch (err: any) {
          const msg =
            err?.name === "AbortError"
              ? "Signup timed out. Is the backend running on http://localhost:8000 ?"
              : "Network error. Is the backend running on http://localhost:8000 ?";
          return { ok: false, error: msg };
        }
      },
      logout: async () => {
        try {
          await apiFetch("/api/auth/logout", { method: "POST" });
        } finally {
          setUser(null);
        }
      },
    };
  }, [loading, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
