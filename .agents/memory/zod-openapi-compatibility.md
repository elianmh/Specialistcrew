---
name: Zod schema conversion compatibility
description: Avoid mixing Orval's generated Zod schemas with the Zod v4 JSON Schema converter.
---

Do not pass Orval-generated Zod schemas directly to the Zod v4 JSON Schema converter without checking their actual Zod generation target.

**Why:** The installed Zod package exposes v4 as a subpath while Orval generates v3 objects. Direct conversion fails despite both imports resolving from the same installed package. Generated date coercion is also not a JSON wire-format schema.

**How to apply:** Generate public JSON Schema from a compatible runtime input schema or the authoritative OpenAPI definitions. Preserve serialized ISO timestamps rather than JavaScript Date objects in HTTP documentation, and exercise the served documentation endpoint.
