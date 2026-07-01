import { Router } from "express";
import { db, usersTable, projectsTable, tasksTable, chatsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

// Middleware to check auth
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

router.get("/data", async (req, res) => {
  // @ts-ignore
  const userId = req.userId as string;
  try {
    const projects = await db.query.projectsTable.findMany({
      where: eq(projectsTable.userId, userId),
      with: { tasks: true },
    });
    const chats = await db.query.chatsTable.findMany({
      where: eq(chatsTable.userId, userId),
    });
    res.json({ projects, chats });
  } catch (err) {
    req.log.error({ err }, "portal data error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
