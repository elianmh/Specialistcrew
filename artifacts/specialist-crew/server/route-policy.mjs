// Validation policy, not a replacement router. Every new App route must be
// classified here; exceptions preserve today's URLs and crawler behavior.
export const publicRoutes = [
  { path: "/", markdown: true, llms: true },
  { path: "/meta-ads-fort-myers", markdown: true, llms: true, slashRedirect: true },
  { path: "/agencia-de-marketing-fort-myers", markdown: true, llms: true, slashRedirect: true },
  { path: "/web-design-fort-myers", markdown: true, llms: true, slashRedirect: true },
  { path: "/auto-dealer-marketing", markdown: true, llms: true, slashRedirect: true },
  { path: "/contractor-marketing-fort-myers", markdown: true, llms: true, slashRedirect: true },
  { path: "/contact", markdown: true, llms: true },
  { path: "/about", markdown: true, llms: true },
  { path: "/privacy", markdown: true, llms: true },
  { path: "/faq", markdown: true, llms: true },
  { path: "/terms", markdown: true, llms: true },
  { path: "/pricing", markdown: true, llms: true, slashRedirect: true },
  { path: "/precios", markdown: true, llms: true, slashRedirect: true },
  { path: "/me", markdown: true, llms: false, exception: "Owner business card is public and in the sitemap, but not editorial content in llms.txt." },
];

// Served by the SPA, but never included in sitemap, llms.txt or Markdown content.
export const unlistedRoutes = [
  "/sign-in/*?", "/sign-up/*?", "/auth/callback", "/login", "/signup",
  "/bienvenida", "/formularios/:id", "/portal", "/admin", "/em/:slug",
];

export const dynamicRoutes = [
  { path: "/sign-in/*?", prefix: "/sign-in", samples: ["/sign-in", "/sign-in/sso-callback"] },
  { path: "/sign-up/*?", prefix: "/sign-up", samples: ["/sign-up", "/sign-up/verify-email-address"] },
  { path: "/em/:slug", prefix: "/em/", samples: ["/em/team-member"] },
  { path: "/formularios/:id", samples: ["/formularios/12345678-1234-1234-1234-123456789abc"] },
];
