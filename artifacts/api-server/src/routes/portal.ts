import { Router } from "express";
import { db, projectsTable, chatsTable, projectRequestsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { randomUUID } from "crypto";
import { sendRequestConfirmation } from "../lib/email";

const router = Router();

router.use(requireAuth);

router.get("/data", async (req, res) => {
  const userId = req.authedUser!.id;
  try {
    const projects = await db.query.projectsTable.findMany({
      where: eq(projectsTable.userId, userId),
      with: { tasks: true },
    });
    const chats = await db.query.chatsTable.findMany({
      where: eq(chatsTable.userId, userId),
    });
    const requests = await db.query.projectRequestsTable.findMany({
      where: eq(projectRequestsTable.userId, userId),
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
    res.json({ projects, chats, requests });
  } catch (err) {
    req.log.error({ err }, "portal data error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/request-project", async (req, res) => {
  const userId = req.authedUser!.id;
  const { title, type, description, budget, timeline } = req.body;

  if (!title || typeof title !== "string" || title.trim().length === 0) {
    res.status(400).json({ error: "Project name is required" });
    return;
  }
  if (!description || typeof description !== "string" || description.trim().length < 10) {
    res.status(400).json({ error: "Please describe your project (at least 10 characters)" });
    return;
  }

  try {
    const [request] = await db.insert(projectRequestsTable).values({
      id: randomUUID(),
      userId,
      title: title.trim(),
      type: type || "other",
      description: description.trim(),
      budget: budget || "",
      timeline: timeline || "",
      status: "PENDING",
    }).returning();

    // Send confirmation email to the client
    const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) }).catch(() => null);
    if (user) {
      sendRequestConfirmation(
        { name: user.name || user.email, email: user.email },
        { title: request.title, description: request.description },
      ).catch(() => {});
    }

    res.json({ ok: true, request });
  } catch (err) {
    req.log.error({ err }, "project request error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
