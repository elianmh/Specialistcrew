import { Router } from "express";
import { db, visitorSessionsTable, visitorEventsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

const router = Router();

// POST /api/track — public, no auth. Accepts events from the frontend.
// Kept lightweight on purpose: fire-and-forget is fine for analytics.
router.post("/", async (req, res) => {
  // Always respond 200 so tracking errors never affect the user
  res.json({ ok: true });

  try {
    const {
      visitorId,
      event,
      page = "/",
      props,
      referrer,
      utmSource,
      utmMedium,
      utmCampaign,
      identifyEmail,
      identifyName,
    } = req.body;

    if (!visitorId || !event) return;

    const ua      = (req.headers["user-agent"] || "").slice(0, 300);
    const rawIp   = ((req.headers["x-forwarded-for"] as string) || req.ip || "");
    const ip      = rawIp.split(",")[0].trim().slice(0, 100);
    const device  = /mobile|android|iphone/i.test(ua)
      ? "mobile"
      : /tablet|ipad/i.test(ua)
      ? "tablet"
      : "desktop";

    // 1. Insert the event record
    await db.insert(visitorEventsTable).values({
      id:        randomUUID(),
      visitorId,
      event,
      page,
      props:     JSON.stringify(props || {}),
    });

    // 2. Upsert the visitor session
    const existing = await db.query.visitorSessionsTable.findFirst({
      where: eq(visitorSessionsTable.visitorId, visitorId),
    });

    const isPageView = event === "page_view";

    if (existing) {
      await db.update(visitorSessionsTable).set({
        lastSeen:    new Date(),
        pageViews:   isPageView ? existing.pageViews + 1 : existing.pageViews,
        totalEvents: existing.totalEvents + 1,
        // Enrich identity only when a form submission provides it
        ...(identifyEmail && !existing.userEmail
          ? { userEmail: identifyEmail, userName: identifyName || existing.userName }
          : {}),
        // Store first referrer / UTM only (don't overwrite)
        ...(referrer    && !existing.referrer    ? { referrer }    : {}),
        ...(utmSource   && !existing.utmSource   ? { utmSource }   : {}),
        ...(utmMedium   && !existing.utmMedium   ? { utmMedium }   : {}),
        ...(utmCampaign && !existing.utmCampaign ? { utmCampaign } : {}),
      }).where(eq(visitorSessionsTable.visitorId, visitorId));
    } else {
      await db.insert(visitorSessionsTable).values({
        id:          randomUUID(),
        visitorId,
        ip,
        userAgent:   ua,
        device,
        referrer:    referrer    || null,
        utmSource:   utmSource   || null,
        utmMedium:   utmMedium   || null,
        utmCampaign: utmCampaign || null,
        userEmail:   identifyEmail || null,
        userName:    identifyName  || null,
        pageViews:   isPageView ? 1 : 0,
        totalEvents: 1,
      });
    }
  } catch (err) {
    // Silent — tracking must never crash the server
    console.error("[track] error", err);
  }
});

export default router;
