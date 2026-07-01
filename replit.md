# Specialist Crew

A full-stack agency website for Specialist Crew — an elite digital engineering agency. Migrated from Next.js/Vercel to Vite+React frontend with Express API backend.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/specialist-crew run dev` — run the frontend (reads PORT env)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: Vite + React 19, wouter routing, GSAP animations, CSS Modules
- API: Express 5 + cookie-parser (auth via `sc_uid` cookie)
- DB: PostgreSQL + Drizzle ORM (with relations defined)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/specialist-crew/` — React+Vite frontend artifact
  - `src/pages/` — Home, Login, Portal, Admin, not-found
  - `src/components/Chatbot.tsx` — AI chatbot with auth wall
  - `src/context/AuthContext.tsx` — auth state (localStorage + cookie)
  - `src/styles/` — CSS Modules for each page + globals
  - `public/smoke-video.mp4` — hero background video
- `artifacts/api-server/` — Express API
  - `src/routes/auth.ts` — POST /api/auth/login, /api/auth/logout
  - `src/routes/portal.ts` — GET /api/portal/data (auth required)
  - `src/routes/admin.ts` — GET /api/admin/users, POST /api/admin/projects, PATCH /api/admin/tasks/:id
- `lib/db/src/schema/users.ts` — DB schema + Drizzle relations (users, projects, tasks, chats)

## Architecture decisions

- Auth: simple cookie-based (`sc_uid` = userId) via Express cookie-parser, no JWT. Frontend caches user in localStorage.
- GSAP animations on Home page: hero title stagger reveal + bento card scroll triggers.
- Vite dev server proxies `/api` → `localhost:8080` (API server).
- DB schema exports Drizzle `relations()` for relational queries (`with: { tasks: true }` etc).
- Login auto-creates user on first sign-in (no separate registration flow).

## Product

- **Home**: Hero with video mask effect, services bento grid, story section, device portfolio, AI chatbot, animated door footer
- **Login**: Dark glass-card login with email/password + Google button
- **Client Portal**: Notion-style dashboard with project progress tracker + saved ideas
- **Admin**: User management with project/task creation (requires ADMIN role)

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- The `index.css` has CSS variables used by shadcn UI components — these must use HSL values (not `red`). See the `:root` block.
- Drizzle relational queries require `relations()` definitions in the schema — not just foreign keys.
- API proxy: Vite `server.proxy` routes `/api` to port 8080 in dev. In production, the API server must be separately deployed.
- `bcryptjs` (not `bcrypt`) is used for password hashing — works on Node without native bindings.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
