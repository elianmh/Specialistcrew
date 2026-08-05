import { useEffect } from "react";
import { useUser } from "@clerk/react";
import { useLocation } from "wouter";

/**
 * Post-sign-in redirect callback.
 *
 * Industry-standard pattern: after Clerk completes authentication it lands here.
 * We ask the backend (the source of truth) what role this user has, then redirect
 * to the appropriate area. The backend's requireAdmin middleware is the real
 * security gate — this is purely a UX convenience redirect.
 */
export default function AuthCallback() {
  const { user, isLoaded } = useUser();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoaded) return;

    if (!user) {
      setLocation("/sign-in");
      return;
    }

    fetch("/api/admin/me", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (d.user?.role === "ADMIN") {
          setLocation("/admin");
        } else {
          setLocation("/portal");
        }
      })
      .catch(() => setLocation("/portal"));
  }, [isLoaded, user, setLocation]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100dvh",
        background: "#f9fafb",
        gap: 12,
      }}
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#f84125"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ animation: "spin 1s linear infinite" }}
      >
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <span style={{ color: "#6b7280", fontSize: "0.9rem" }}>Verificando acceso…</span>
    </div>
  );
}
