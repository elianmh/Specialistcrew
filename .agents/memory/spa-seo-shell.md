---
name: SPA SEO shell
description: SEO pattern for Specialist Crew's client-rendered homepage.
---

For this SPA, keep the canonical title and description in the static HTML shell, include a crawler-visible H1 fallback there, and ensure the rendered homepage has exactly one fixed H1. Decorative animation must not mutate the H1 text or create duplicate headings.

**Why:** A crawler audit reported no H1 even though the React page had animated headings, and the animation could temporarily replace the intended heading text.

**How to apply:** When changing the homepage hero or SEO copy, validate both the raw index HTML and the rendered DOM, including title/description character counts and H1 count.