---
name: Managed workflow build context
description: Standalone checks do not automatically inherit the artifact environment supplied to managed workflows.
---

A standalone shell check does not inherit all environment values provided to a managed artifact workflow.

**Why:** A healthy running frontend still failed standalone Vite builds when the shell lacked the workflow's public PORT and BASE_PATH context. This was a check setup issue, not a broken application.

**How to apply:** Obtain the artifact's actual public routing and port configuration and supply it transiently when running standalone checks. Do not weaken configuration guards or change workspace secrets to make a manual build pass.
