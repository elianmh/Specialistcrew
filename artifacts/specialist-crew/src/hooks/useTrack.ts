/**
 * useTrack — first-party analytics hook.
 *
 * • Generates / retrieves a stable visitor ID stored in localStorage (sc_vid).
 * • Reads UTM params from the URL on first load.
 * • Exposes trackEvent() for explicit events.
 * • PageTracker component calls it automatically on every route change.
 */

const VID_KEY = "sc_vid";

// ── Visitor ID (module-level singleton so every call shares the same ID) ──────

function getOrCreateVid(): string {
  try {
    let vid = localStorage.getItem(VID_KEY);
    if (!vid) {
      vid = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(VID_KEY, vid);
    }
    return vid;
  } catch {
    return "anon-" + Math.random().toString(36).slice(2);
  }
}

export const visitorId: string = getOrCreateVid();

// ── UTM helpers ───────────────────────────────────────────────────────────────

function readUtm() {
  try {
    const p = new URLSearchParams(window.location.search);
    return {
      utmSource:   p.get("utm_source")   || undefined,
      utmMedium:   p.get("utm_medium")   || undefined,
      utmCampaign: p.get("utm_campaign") || undefined,
    };
  } catch {
    return {};
  }
}

// ── Core send function (no React dependency) ──────────────────────────────────

export async function trackEvent(
  event: string,
  props?: Record<string, unknown>,
  identifyEmail?: string,
  identifyName?: string,
): Promise<void> {
  try {
    const body = {
      visitorId,
      event,
      page:     typeof window !== "undefined" ? window.location.pathname : "/",
      referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
      props,
      identifyEmail,
      identifyName,
      ...readUtm(),
    };
    // fire-and-forget — don't await in the caller when not needed
    fetch("/api/track", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(body),
    }).catch(() => {});   // swallow network errors silently
  } catch {
    // tracking must never break UX
  }
}
