import { Router } from "express";
import { db, usersTable, projectsTable, tasksTable, chatsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

const router = Router();

// Auth check
router.use((req, res, next) => {
  const userId = req.cookies?.sc_uid;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  // @ts-ignore
  req.userId = userId;
  next();
});

router.get("/users", async (req, res) => {
  try {
    const users = await db.query.usersTable.findMany({
      with: {
        chats: true,
        projects: { with: { tasks: true } },
      },
      orderBy: (u, { desc }) => [desc(u.createdAt)],
    });
    res.json({ users });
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

export default router;
