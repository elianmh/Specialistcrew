import { Router } from "express";
import { db, usersTable, projectsTable, tasksTable, projectRequestsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, requireAdmin } from "../middleware/auth";

const router = Router();

router.use(requireAuth);
router.use(requireAdmin);

router.get("/users", async (req, res) => {
  try {
    const users = await db.query.usersTable.findMany({
      with: {
        chats: true,
        projects: { with: { tasks: true } },
      },
      orderBy: (u, { desc }) => [desc(u.createdAt)],
    });

    const safeUsers = users.map(({ passwordHash: _ph, ...u }) => u);
    res.json({ users: safeUsers });
  } catch (err) {
    req.log.error({ err }, "admin users error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/projects", async (req, res) => {
  const { userId, title } = req.body;
  if (!userId || !title) {
    res.status(400).json({ error: "userId and title required" });
    return;
  }
  try {
    const projectId = randomUUID();
    await db.insert(projectsTable).values({ id: projectId, userId, title });
    const defaultTasks = ["Discovery Call", "UX/UI Design", "Development Phase", "QA & Launch"];
    for (const taskTitle of defaultTasks) {
      await db.insert(tasksTable).values({ id: randomUUID(), projectId, title: taskTitle, completed: false });
    }
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "create project error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/tasks/:taskId", async (req, res) => {
  const { taskId } = req.params;
  const { completed } = req.body;
  try {
    await db.update(tasksTable).set({ completed }).where(eq(tasksTable.id, taskId));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "toggle task error");
    res.status(500).json({ error: "Server error" });
  }
});

// ── Project Requests (submitted from client portal) ──
router.get("/requests", async (req, res) => {
  try {
    const requests = await db
      .select({
        id: projectRequestsTable.id,
        title: projectRequestsTable.title,
        type: projectRequestsTable.type,
        description: projectRequestsTable.description,
        budget: projectRequestsTable.budget,
        timeline: projectRequestsTable.timeline,
        status: projectRequestsTable.status,
        createdAt: projectRequestsTable.createdAt,
        userId: projectRequestsTable.userId,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(projectRequestsTable)
      .leftJoin(usersTable, eq(projectRequestsTable.userId, usersTable.id))
      .orderBy(projectRequestsTable.createdAt);

    res.json({ requests });
  } catch (err) {
    req.log.error({ err }, "admin requests error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/requests/:id", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const valid = ["PENDING", "REVIEWED", "APPROVED", "REJECTED"];
  if (!valid.includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }
  try {
    await db.update(projectRequestsTable).set({ status }).where(eq(projectRequestsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "update request status error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
