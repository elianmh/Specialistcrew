import { Router } from "express";
import { db, businessCardTable, usersTable } from "@workspace/db";
import { and, eq, ne, sql } from "drizzle-orm";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth";
import { randomUUID } from "crypto";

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

const TEAM_CARD_DEFAULTS = {
  title:            "",
  company:          "Specialist Crew",
  tagline:          "",
  tags:             "[]",
  profileImage:     null as string | null,
  bannerImage:      null as string | null,
  bannerColor:      "#FF3C00",
  accentColor:      "#FF3C00",
  profilePhotoSize: 92,
  bannerBgColor:    "#000000",
  bannerPositionX:  50,
  bannerPositionY:  50,
  links:             "[]",
};

type CardRow = typeof businessCardTable.$inferSelect;

const CARD_COLUMNS_WITHOUT_USER_ID = {
  id: businessCardTable.id,
  name: businessCardTable.name,
  title: businessCardTable.title,
  company: businessCardTable.company,
  tagline: businessCardTable.tagline,
  tags: businessCardTable.tags,
  profileImage: businessCardTable.profileImage,
  bannerImage: businessCardTable.bannerImage,
  bannerColor: businessCardTable.bannerColor,
  accentColor: businessCardTable.accentColor,
  slug: businessCardTable.slug,
  links: businessCardTable.links,
  profilePhotoSize: businessCardTable.profilePhotoSize,
  bannerBgColor: businessCardTable.bannerBgColor,
  bannerPositionX: businessCardTable.bannerPositionX,
  bannerPositionY: businessCardTable.bannerPositionY,
  updatedAt: businessCardTable.updatedAt,
};

function isMissingUserIdColumn(error: unknown): boolean {
  let current: unknown = error;
  while (current instanceof Error) {
    if (/user_id[\s\S]*does not exist|does not exist[\s\S]*user_id/i.test(current.message)) return true;
    current = current.cause;
  }
  return false;
}

async function getCardById(id: string): Promise<CardRow | undefined> {
  const [card] = await db
    .select(CARD_COLUMNS_WITHOUT_USER_ID)
    .from(businessCardTable)
    .where(eq(businessCardTable.id, id))
    .limit(1);
  return card ? { ...card, userId: null } : undefined;
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

async function uniqueSlug(preferred: string, excludeId?: string): Promise<string> {
  const base = slugify(preferred) || `member-${randomUUID().slice(0, 8)}`;
  let candidate = base;
  let suffix = 2;
  while (true) {
    const existing = await db.query.businessCardTable.findFirst({
      where: excludeId
        ? (card, { and }) => and(eq(card.slug, candidate), ne(card.id, excludeId))
        : eq(businessCardTable.slug, candidate),
    });
    if (!existing) return candidate;
    candidate = `${base}-${suffix++}`;
  }
}

async function getDefaultCard(): Promise<CardRow> {
  let card = await getCardById("default");
  if (!card) {
    await db.insert(businessCardTable).values(DEFAULT_CARD);
    card = await getCardById("default");
  }
  return card!;
}

export async function getOrCreateCard(userId?: string, isOwner = false): Promise<CardRow> {
  if (!userId) return getDefaultCard();

  // /me belongs exclusively to the primary owner.
  if (isOwner) {
    const ownerCard = await getDefaultCard();
    if (ownerCard.userId !== userId) {
      try {
        await db.update(businessCardTable)
          .set({ userId, slug: "me" })
          .where(eq(businessCardTable.id, ownerCard.id));
      } catch (error) {
        if (!isMissingUserIdColumn(error)) throw error;
        return ownerCard;
      }
      return { ...ownerCard, userId, slug: "me" };
    }
    return ownerCard;
  }

  let card = await db.query.businessCardTable.findFirst({
    where: eq(businessCardTable.userId, userId),
  }).catch((error) => {
    if (isMissingUserIdColumn(error)) return undefined;
    throw error;
  });
  if (card) return card;

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
  });
  const slug = await uniqueSlug(user?.name || "team-member");
  const id = randomUUID();
  await db.insert(businessCardTable).values({
    ...TEAM_CARD_DEFAULTS,
    id,
    userId,
    name: user?.name || "",
    slug,
  });
  card = await db.query.businessCardTable.findFirst({ where: eq(businessCardTable.id, id) });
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
    const user = req.authedUser!;
    const isOwner = user.permissions.length === 0;
    const card = await getOrCreateCard(user.id, isOwner);
    res.json({ card: parseCard(card), isOwner: isOwner || card.id === "default" });
  } catch (err) {
    req.log.error({ err }, "admin get card error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Admin PUT ── */
router.put("/config", requireAuth, requireAdmin, requirePermission("card"), async (req, res) => {
  const { name, title, company, tagline, tags, profileImage, bannerImage, bannerColor, accentColor, slug, links, profilePhotoSize, bannerBgColor, bannerPositionX, bannerPositionY } = req.body;
  try {
    const user = req.authedUser!;
    const isOwner = user.permissions.length === 0;
    const current = await getOrCreateCard(user.id, isOwner);
    const isPrimaryOwnerCard = isOwner || current.id === "default";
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
    if (isPrimaryOwnerCard) {
      update.slug = "me";
    } else if (slug !== undefined) {
      const normalizedSlug = slugify(typeof slug === "string" ? slug : "");
      if (!normalizedSlug) {
        res.status(400).json({ error: "A valid card link is required" });
        return;
      }
      const duplicate = await db.query.businessCardTable.findFirst({
        where: (card, { and }) => and(eq(card.slug, normalizedSlug), ne(card.id, current.id)),
      });
      if (duplicate) {
        res.status(409).json({ error: "That card link is already in use" });
        return;
      }
      update.slug = normalizedSlug;
    }
    if (links            !== undefined) update.links            = JSON.stringify(links);
    if (profilePhotoSize !== undefined) update.profilePhotoSize = Number(profilePhotoSize);
    if (bannerBgColor    !== undefined) update.bannerBgColor    = bannerBgColor;
    if (bannerPositionX  !== undefined) update.bannerPositionX  = Number(bannerPositionX);
    if (bannerPositionY  !== undefined) update.bannerPositionY  = Number(bannerPositionY);
    const expected = req.body.expectedUpdatedAt;
    if (expected !== undefined && (typeof expected !== "string" || expected.length > 40 || !Number.isFinite(Date.parse(expected)))) {
      res.status(400).json({ error: "Versión de tarjeta no válida. Recarga la tarjeta antes de guardar." }); return;
    }
    // Monotonic, millisecond-resolution revisions prevent a stale open editor
    // from silently overwriting a newer agent or teammate update.
    update.updatedAt = sql`greatest(date_trunc('milliseconds', now()), date_trunc('milliseconds', ${businessCardTable.updatedAt}) + interval '1 millisecond')`;
    const [card] = await db.update(businessCardTable).set(update).where(and(
      eq(businessCardTable.id, current.id),
      expected === undefined ? undefined : sql`date_trunc('milliseconds', ${businessCardTable.updatedAt}) = ${expected}::timestamptz`,
    )).returning();
    if (!card) {
      res.status(409).json({ error: "La tarjeta cambió en otra sesión o mediante un agente. Tus cambios siguen en el formulario. Recarga la versión actual antes de guardar." }); return;
    }
    res.json({ card: parseCard(card), isOwner: isPrimaryOwnerCard });
  } catch (err) {
    req.log.error({ err }, "admin update card error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Public GET for agency-member cards ── */
router.get("/member/:slug", async (req, res) => {
  try {
    const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
    const [legacyCompatibleCard] = slug === "me"
      ? await db
        .select(CARD_COLUMNS_WITHOUT_USER_ID)
        .from(businessCardTable)
        .where(eq(businessCardTable.id, "default"))
        .limit(1)
      : await db
        .select(CARD_COLUMNS_WITHOUT_USER_ID)
        .from(businessCardTable)
        .where(and(eq(businessCardTable.slug, slug), ne(businessCardTable.id, "default")))
        .limit(1);
    const card: CardRow | undefined = legacyCompatibleCard
      ? { ...legacyCompatibleCard, userId: null }
      : undefined;
    if (!card) {
      res.status(404).json({ error: "Card not found" });
      return;
    }
    res.json({ card: parseCard(card) });
  } catch (err) {
    req.log.error({ err }, "get member card by slug error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
