import { Router } from "express";
import { db, appSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth";

const router = Router();

async function getOrCreateSettings() {
  let s = await db.query.appSettingsTable.findFirst({ where: eq(appSettingsTable.id, "default") });
  if (!s) {
    await db.insert(appSettingsTable).values({ id: "default" });
    s = await db.query.appSettingsTable.findFirst({ where: eq(appSettingsTable.id, "default") });
  }
  return s!;
}

router.get("/", requireAuth, requireAdmin, requirePermission("notifications"), async (req, res) => {
  try {
    res.json({ settings: await getOrCreateSettings() });
  } catch (err) {
    req.log.error({ err }, "get settings error");
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/", requireAuth, requireAdmin, requirePermission("notifications"), async (req, res) => {
  const { notifySignup, notifySignin, adminEmail } = req.body;
  try {
    await getOrCreateSettings();
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (notifySignup !== undefined) update.notifySignup = Boolean(notifySignup);
    if (notifySignin !== undefined) update.notifySignin = Boolean(notifySignin);
    if (adminEmail  !== undefined) update.adminEmail  = adminEmail;
    await db.update(appSettingsTable).set(update).where(eq(appSettingsTable.id, "default"));
    res.json({ settings: await getOrCreateSettings() });
  } catch (err) {
    req.log.error({ err }, "update settings error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
export { getOrCreateSettings };
