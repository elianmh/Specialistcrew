---
name: SPA SEO shell
description: SEO pattern for Specialist Crew's client-rendered homepage.
---

For this SPA, keep the canonical title and description in the static HTML shell, include a crawler-visible H1 fallback there, and ensure the rendered homepage has exactly one fixed H1. Decorative animation must not mutate the H1 text or create duplicate headings.

**Why:** A crawler audit reported no H1 even though the React page had animated headings, and the animation could temporarily replace the intended heading text.

**How to apply:** When changing the homepage hero or SEO copy, validate both the raw index HTML and the rendered DOM, including title/description character counts and H1 count.

Position the homepage for SWFL rather than only Fort Myers; keep the existing city-specific service pages targeted to Fort Myers.

**Why:** The user requested “for SWFL” instead of Fort Myers in the homepage heading.

**How to apply:** Preserve that regional homepage positioning when revising hero or SEO copy, without broad city-page URL changes.

Public service-page copy must stay consistent across the rendered page, crawler HTML, Markdown and FAQ structured data; the local-search H1 must be visibly readable, not hidden keyword text.

**Why:** Separate copies can disagree even when the React page looks correct, and preserving an animated hero must not hide the actual local service heading.

**How to apply:** Share service prose between representations and check the raw response as well as the visible page whenever SEO copy changes.

For the Meta Ads landing page, omit the proof/results section until real client figures are supplied; do not publish empty placeholders or invented figures.

**Why:** The user explicitly chose to launch without that section when verified figures are unavailable.

**How to apply:** Industry examples may describe service applications, but must not be presented as measured client results without supporting data.

For Web Design marketing copy, leave out starting prices and website-ownership promises until the user confirms those policies.

**Why:** The user approved integrating the supplied draft with its unconfirmed price and ownership answer omitted.

**How to apply:** Do not restore those claims from the uploaded draft or use them in FAQ structured data without confirmation.

For Auto Dealer marketing, omit Mazda relationship/case mentions and brand/market exclusivity until confirmed for publication.

**Why:** The user approved integrating the dealer draft with those unconfirmed claims removed.

**How to apply:** Discuss dealership goals and scoped capabilities, not guaranteed sales, rankings, response times or invented client outcomes.

For the Contractor page, use real photos from Green Touch Groundworks as requested by the user; omit the unverified 20-truck case, rating, testimonial and exclusivity policy.

**Why:** The user approved the adjusted contractor content and specifically requested photos from Green Touch's profile.

**How to apply:** Verify the actual photo source before crediting work to the company. A generic image on its website does not establish that it depicts its crew or projects.

Treat the Spanish agency landing page as the Spanish-language entry point paired with the English homepage, not as a translation of the Meta Ads service page.

**Why:** The approved Spanish content describes the full agency offering; pairing it with a narrower service page would misrepresent the language alternatives.

**How to apply:** Keep language alternatives reciprocal for the agency entry points only, give each its own canonical URL, and reset document language when navigating back to English pages.

Treat the route JSON-LD as replaceable page state, while retaining a static copy in the compiled HTML and direct server responses. Removing stale markup must not mean requiring JavaScript for crawlers.

**Why:** Client-side navigation can leave the initial route's FAQ and Service graph in the document even after ordinary metadata has changed. The homepage graph must also be restored when returning from a service page.

**How to apply:** Any SEO changes must cover direct loads without JavaScript and round trips through the SPA, including browser back/forward and routes without a graph. Only mark up FAQ content actually shown on that page.