---
name: Drizzle db package composite build
description: Why adding a new table to lib/db/src/schema can typecheck-fail in dependent packages until a manual rebuild
---

`@workspace/db`'s `package.json` `exports` field points at `./src/index.ts` directly (source, not `dist`), so runtime (tsx/esbuild) always sees fresh schema changes immediately.

However, `lib/db/tsconfig.json` has `"composite": true` and dependent packages (e.g. `artifacts/api-server`) reference it via TS project references. TypeScript project references resolve through the emitted `.d.ts` files in `dist/`, not the source. So after adding/changing exports in `lib/db/src/schema/*.ts`, dependent packages' `tsc --noEmit` can fail with "has no exported member" even though the runtime code is correct.

**Why:** stale `.d.ts` declaration files in `lib/db/dist` don't reflect new schema exports until rebuilt.

**How to apply:** after editing `lib/db/src/schema/*.ts`, run `cd lib/db && npx tsc -b --force` (or equivalent) to regenerate `dist/**/*.d.ts` before running typecheck on packages that depend on `@workspace/db`. This project has no dedicated `build` script in `lib/db/package.json` for this — `tsc -b --force` is the workaround.
