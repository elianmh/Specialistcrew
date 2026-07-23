import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string; user?: User }>;
  signUp: (name: string, email: string, password: string) => Promise<{ error?: string; user?: User }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("sc_user");
    if (stored) {
      try { setUser(JSON.parse(stored)); } catch {}
    }
    // Always verify with server to get the fresh role
    fetch("/api/auth/me", { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem("sc_user", JSON.stringify(data.user));
        } else {
          setUser(null);
          localStorage.removeItem("sc_user");
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || "Credenciales inválidas" };
      setUser(data.user);
      localStorage.setItem("sc_user", JSON.stringify(data.user));
      return { user: data.user as User };
    } catch {
      return { error: "Error de red. Inténtalo de nuevo." };
    }
  };

  const signUp = async (name: string, email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || "Error al crear la cuenta" };
      setUser(data.user);
      localStorage.setItem("sc_user", JSON.stringify(data.user));
      return { user: data.user as User };
    } catch {
      return { error: "Error de red. Inténtalo de nuevo." };
    }
  };

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
    localStorage.removeItem("sc_user");
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
