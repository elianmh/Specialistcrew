import { Router } from "express";
import { db, projectsTable, chatsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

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
    res.json({ projects, chats });
  } catch (err) {
    req.log.error({ err }, "portal data error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
