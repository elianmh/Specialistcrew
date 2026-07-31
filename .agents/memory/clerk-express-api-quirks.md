---
name: Clerk Express API Quirks
description: Non-obvious behaviors of @clerk/express that caused hard-to-diagnose 500 errors in auth middleware.
---

## clerkClient is an object, not a factory function

**Rule:** Use `clerkClient.users.getUser(id)` — do NOT call it as `clerkClient()`.

**Why:** In `@clerk/express`, `clerkClient` is exported as a pre-initialized `ClerkClient` object. Calling it as `await (await clerkClient()).users.getUser(id)` throws `TypeError: clerkClient is not a function` at runtime, causing every protected API endpoint to return 500.

**How to apply:** Any time you need to call Clerk's backend API (getUser, etc.) from Express middleware, use the object directly:
```ts
import { clerkClient } from "@clerk/express";
const user = await clerkClient.users.getUser(clerkUserId);
```

## clerkMiddleware does not accept a function argument

**Rule:** Use `app.use(clerkMiddleware())` with no arguments; let Clerk read `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from env.

**Why:** Passing a function `clerkMiddleware((req) => ({ publishableKey: ... }))` is not a supported signature. It silently breaks `getAuth(req)` context setup, causing all downstream `requireAuth` calls to throw and return 500.

## cssLayerName: "clerk" breaks Tailwind v4 button styles

**Rule:** Do NOT set `cssLayerName: "clerk"` in the Clerk appearance config when using Tailwind v4.

**Why:** When Clerk's CSS is placed inside `@layer clerk`, Tailwind's preflight `button { background-color: transparent }` (in `@layer base`) can override Clerk's button fill because of specificity/ordering edge cases in the Vite pipeline. Result: primary buttons render as outline-only with no fill.

**Fix:** Remove `cssLayerName` entirely. Clerk injects unlayered CSS (highest cascade priority) by default, which correctly overrides Tailwind preflight. Add explicit `@layer clerk { .cl-formButtonPrimary { background-color: ... } }` overrides in your global CSS as a safety net.
