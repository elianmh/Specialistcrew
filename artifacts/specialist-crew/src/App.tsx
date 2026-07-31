import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useClerk } from "@clerk/react";
import Home from "./pages/Home";
import Portal from "./pages/Portal";
import Admin from "./pages/Admin";
import Contact from "./pages/Contact";
import FAQ from "./pages/FAQ";
import Terms from "./pages/Terms";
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
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
    socialButtonsPlacement: "top" as const,
    socialButtonsVariant: "blockButton" as const,
  },
  variables: {
    colorPrimary: "#f84125",
    colorForeground: "#0a0a0a",
    colorMutedForeground: "#6b7280",
    colorDanger: "#dc2626",
    colorBackground: "#ffffff",
    colorInput: "#f9fafb",
    colorInputForeground: "#0a0a0a",
    colorNeutral: "#e5e7eb",
    fontFamily: "'Inter', system-ui, sans-serif",
    borderRadius: "10px",
  },
  elements: {
    rootBox: "w-full flex justify-center items-center min-h-[100dvh] px-4",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-xl border border-gray-100",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-gray-900 font-bold",
    headerSubtitle: "text-gray-500",
    socialButtonsBlockButtonText: "text-gray-700 font-medium",
    formFieldLabel: "text-gray-700 font-medium",
    footerActionLink: "text-[#f84125] font-medium hover:text-[#d63520]",
    footerActionText: "text-gray-500",
    dividerText: "text-gray-400",
    identityPreviewEditButton: "text-[#f84125]",
    formFieldSuccessText: "text-green-600",
    alertText: "text-red-700",
    logoBox: "justify-center py-2",
    logoImage: "h-8 w-auto",
    socialButtonsBlockButton: "border border-gray-200 bg-white hover:bg-gray-50 rounded-lg",
    formButtonPrimary: "bg-[#f84125] hover:bg-[#d63520] text-white font-semibold rounded-lg",
    formFieldInput: "border-gray-200 bg-gray-50 text-gray-900 rounded-lg focus:ring-[#f84125] focus:border-[#f84125]",
    footerAction: "border-t border-gray-100 bg-gray-50",
    dividerLine: "bg-gray-200",
    alert: "rounded-lg",
    otpCodeFieldInput: "border-gray-200 rounded-lg",
    formFieldRow: "gap-1",
    main: "p-6",
  },
};

function SignInPage() {
  return (
    <div style={{ background: "#f9fafb", minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} fallbackRedirectUrl={`${basePath}/admin`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div style={{ background: "#f9fafb", minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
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
          {/* Legacy redirects */}
          <Route path="/login">{() => { window.location.replace(`${basePath}/sign-in`); return null; }}</Route>
          <Route path="/signup">{() => { window.location.replace(`${basePath}/sign-up`); return null; }}</Route>
          <Route path="/portal" component={Portal} />
          <Route path="/admin" component={Admin} />
          <Route path="/contact" component={Contact} />
          <Route path="/faq" component={FAQ} />
          <Route path="/terms" component={Terms} />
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
