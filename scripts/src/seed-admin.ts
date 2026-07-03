import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

const ADMIN_EMAIL = "elianmh21@gmail.com";
const ADMIN_NAME = "Elian";

async function seedAdmin() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    throw new Error("ADMIN_PASSWORD env var must be set to seed the admin user.");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.email, ADMIN_EMAIL) });

  if (existing) {
    await db
      .update(usersTable)
      .set({ passwordHash, role: "ADMIN", name: existing.name ?? ADMIN_NAME })
      .where(eq(usersTable.id, existing.id));
    console.log(`Updated existing user ${ADMIN_EMAIL} -> role ADMIN, password synced from ADMIN_PASSWORD.`);
  } else {
    await db.insert(usersTable).values({
      id: randomUUID(),
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      passwordHash,
      role: "ADMIN",
    });
    console.log(`Created admin user ${ADMIN_EMAIL} with role ADMIN.`);
  }

  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error("Failed to seed admin user:", err);
  process.exit(1);
});
