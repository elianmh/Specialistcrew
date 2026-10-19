---
name: Agent API client compatibility
description: Distinguish published API failures from User-Agent-based edge filtering.
---

When checking the published employee-card API, compare clients before changing application authorization.

**Why:** The public OpenAPI returned 200 through curl and Node fetch, but Python urllib's default User-Agent received a 403 with error code 1010. Curl reproduced the block when given the Python User-Agent. A blanket claim that the application API is down would be incorrect.

**How to apply:** Use curl or Node for baseline checks. If a Python agent fails, compare its User-Agent and response body with the working baseline; investigate upstream filtering rather than weakening API key validation. This observation does not establish compatibility with every external AI agent.
