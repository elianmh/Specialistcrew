import { Router } from "express";
import { db, businessCardTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth";

const router = Router();

const DEFAULT_CARD = {
  id:               "default",
  name:             "Elian Madrazo",
  title:            "Founder",
  company:          "Specialist Crew",
  tagline:          "Meta Ads Manager\nWeb Dev",
  tags:             JSON.stringify(["Engineer"]),
  profileImage:     null as string | null,
  bannerImage:      null as string | null,
  bannerColor:      "#FF3C00",
  accentColor:      "#FF3C00",
  slug:             "me",
  profilePhotoSize: 92,
  bannerBgColor:    "#000000",
  bannerPositionX:  50,
  bannerPositionY:  50,
  links: JSON.stringify([
    { id: "1", type: "phone",     label: "Mobile",                  value: "+12397105099" },
    { id: "2", type: "email",     label: "Business eMail",          value: "main@myspecialistcrew.com" },
    { id: "3", type: "url",       label: "My Web",                  value: "https://myspecialistcrew.com" },
    { id: "4", type: "location",  label: "Location",                value: "Cape Coral, Florida, USA" },
    { id: "5", type: "instagram", label: "Follow me on Instagram",  value: "@elian_madrz" },
    { id: "6", type: "tiktok",    label: "Follow me on TikTok",     value: "@elian.madrazo" },
    { id: "7", type: "whatsapp",  label: "Add me on WhatsApp",      value: "+12397105099" },
    { id: "8", type: "cashapp",   label: "Pay via CashApp",         value: "$ElianMadrazo" },
  ]),
};

type CardRow = typeof businessCardTable.$inferSelect;

async function getOrCreateCard(): Promise<CardRow> {
  let card = await db.query.businessCardTable.findFirst({ where: eq(businessCardTable.id, "default") });
  if (!card) {
    await db.insert(businessCardTable).values(DEFAULT_CARD);
    card = await db.query.businessCardTable.findFirst({ where: eq(businessCardTable.id, "default") });
  }
  return card!;
}

function parseCard(raw: CardRow) {
  return {
    ...raw,
    tags:  JSON.parse(raw.tags  || "[]") as string[],
    links: JSON.parse(raw.links || "[]") as Array<{ id: string; type: string; label: string; value: string }>,
  };
}

/* ── Public GET ── */
router.get("/", async (req, res) => {
  try {
    res.json({ card: parseCard(await getOrCreateCard()) });
  } catch (err) {
    req.log.error({ err }, "get card error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Admin GET ── */
router.get("/config", requireAuth, requireAdmin, requirePermission("card"), async (req, res) => {
  try {
    res.json({ card: parseCard(await getOrCreateCard()) });
  } catch (err) {
    req.log.error({ err }, "admin get card error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Admin PUT ── */
router.put("/config", requireAuth, requireAdmin, requirePermission("card"), async (req, res) => {
  const { name, title, company, tagline, tags, profileImage, bannerImage, bannerColor, accentColor, slug, links, profilePhotoSize, bannerBgColor, bannerPositionX, bannerPositionY } = req.body;
  try {
    await getOrCreateCard();
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (name             !== undefined) update.name             = name;
    if (title            !== undefined) update.title            = title;
    if (company          !== undefined) update.company          = company;
    if (tagline          !== undefined) update.tagline          = tagline;
    if (tags             !== undefined) update.tags             = JSON.stringify(tags);
    if (profileImage     !== undefined) update.profileImage     = profileImage || null;
    if (bannerImage      !== undefined) update.bannerImage      = bannerImage  || null;
    if (bannerColor      !== undefined) update.bannerColor      = bannerColor;
    if (accentColor      !== undefined) update.accentColor      = accentColor;
    if (slug             !== undefined) update.slug             = slug;
    if (links            !== undefined) update.links            = JSON.stringify(links);
    if (profilePhotoSize !== undefined) update.profilePhotoSize = Number(profilePhotoSize);
    if (bannerBgColor    !== undefined) update.bannerBgColor    = bannerBgColor;
    if (bannerPositionX  !== undefined) update.bannerPositionX  = Number(bannerPositionX);
    if (bannerPositionY  !== undefined) update.bannerPositionY  = Number(bannerPositionY);
    await db.update(businessCardTable).set(update).where(eq(businessCardTable.id, "default"));
    const card = await db.query.businessCardTable.findFirst({ where: eq(businessCardTable.id, "default") });
    res.json({ card: parseCard(card!) });
  } catch (err) {
    req.log.error({ err }, "admin update card error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
