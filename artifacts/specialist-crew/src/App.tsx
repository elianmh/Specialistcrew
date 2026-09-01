import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";

import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useClerk } from "@clerk/react";
import Home from "./pages/Home";
import Portal from "./pages/Portal";
import Admin from "./pages/Admin";
import AuthCallback from "./pages/AuthCallback";
import Contact from "./pages/Contact";
import FAQ from "./pages/FAQ";
import Terms from "./pages/Terms";
import Card from "./pages/Card";
import NotFound from "./pages/not-found";
import PageTracker from "./components/PageTracker";
import "./styles/globals.css";

const queryClient = new QueryClient();

// REQUIRED — resolves publishable key from hostname (dev + prod)
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

// REQUIRED — empty in dev (intentional), auto-set in prod; do NOT gate on NODE_ENV
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  layout: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
    socialButtonsPlacement: "top" as const,
    socialButtonsVariant: "blockButton" as const,
  },
  variables: {
    colorPrimary: "#f84125",
    colorForeground: "#111827",
    colorMutedForeground: "#6b7280",
    colorDanger: "#dc2626",
    colorBackground: "#ffffff",
    colorInput: "#f9fafb",
    colorInputForeground: "#111827",
    colorNeutral: "#6b7280",
    fontFamily: "'Inter', system-ui, sans-serif",
    borderRadius: "8px",
    fontSize: "15px",
  },
};

function SignInPage() {
  return (
    <div style={{ background: "#f9fafb", minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} fallbackRedirectUrl={`${basePath}/auth/callback`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div style={{ background: "#f9fafb", minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} fallbackRedirectUrl={`${basePath}/auth/callback`} />
    </div>
  );
}

/** Invalidates React Query cache when the signed-in user changes */
function ClerkCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    return addListener(({ user }) => {
      const id = user?.id ?? null;
      if (prevRef.current !== undefined && prevRef.current !== id) qc.clear();
      prevRef.current = id;
    });
  }, [addListener, qc]);

  return null;
}

function Router() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey!}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: "Welcome back", subtitle: "Sign in to your Specialist Crew account" } },
        signUp: { start: { title: "Create your account", subtitle: "Join Specialist Crew and manage your projects" } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkCacheInvalidator />
        <PageTracker />
        <Switch>
          <Route path="/" component={Home} />
          {/* REQUIRED — /*? is the only wouter syntax that matches Clerk's OAuth sub-paths */}
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
          <Route path="/auth/callback" component={AuthCallback} />
          {/* Legacy redirects */}
          <Route path="/login">{() => { window.location.replace(`${basePath}/sign-in`); return null; }}</Route>
          <Route path="/signup">{() => { window.location.replace(`${basePath}/sign-up`); return null; }}</Route>
          <Route path="/portal" component={Portal} />
          <Route path="/admin" component={Admin} />
          <Route path="/contact" component={Contact} />
          <Route path="/faq" component={FAQ} />
          <Route path="/terms" component={Terms} />
          <Route path="/me/:slug" component={Card} />
          <Route path="/me" component={Card} />
          <Route component={NotFound} />
        </Switch>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  if (!clerkPubKey) {
    return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Auth not configured.</div>;
  }
  return (
    <WouterRouter base={basePath}>
      <Router />
    </WouterRouter>
  );
}

export default App;
