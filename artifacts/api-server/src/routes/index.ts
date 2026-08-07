import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import portalRouter from "./portal";
import adminRouter from "./admin";
import leadsRouter from "./leads";
import contactsRouter from "./contacts";
import publicLeadsRouter from "./public-leads";
import portfolioRouter from "./portfolio";
import faqRouter from "./faq";
import trackRouter from "./track";
import cardRouter from "./card";
import settingsRouter from "./settings";
import mcpRouter from "./mcp";
import mcpRemoteRouter from "./mcp-remote";
import mcpOauthRouter from "./mcp-oauth";
import storageRouter from "./storage";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use("/auth", authRouter);
router.use("/portal", portalRouter);
router.use("/admin/leads", leadsRouter);
router.use("/admin/contacts", contactsRouter);
router.use("/admin", adminRouter);
router.use("/leads", publicLeadsRouter);
router.use("/portfolio", portfolioRouter);
router.use("/faq", faqRouter);
router.use("/track", trackRouter);
router.use("/card", cardRouter);
router.use("/admin/settings", settingsRouter);
router.use("/mcp", mcpRouter);
router.use("/mcp-remote", mcpRemoteRouter);
router.use("/mcp-oauth", mcpOauthRouter);
router.use(storageRouter);

export default router;
