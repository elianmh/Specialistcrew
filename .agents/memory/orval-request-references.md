---
name: Orval request references
description: Avoid duplicate request-body exports in the combined generated API and Zod barrel.
---

Use named component schema references for new request bodies rather than inline object definitions.

**Why:** With this project's dual TypeScript/Zod generation, an inline request body produced a type and a Zod value with the same exported name across separate generated modules; their shared barrel failed with TS2308. A named component reference avoids the collision.

**How to apply:** Define the input schema in OpenAPI components and reference it from the operation's request body before regenerating. Do not hand-edit generated output to suppress the error.