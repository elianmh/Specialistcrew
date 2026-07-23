import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import portalRouter from "./portal";
import adminRouter from "./admin";
import leadsRouter from "./leads";
import publicLeadsRouter from "./public-leads";
import portfolioRouter from "./portfolio";
import setupRouter from "./setup";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/portal", portalRouter);
router.use("/admin/leads", leadsRouter);
router.use("/admin", adminRouter);
router.use("/leads", publicLeadsRouter);
router.use("/portfolio", portfolioRouter);
router.use("/setup", setupRouter);

export default router;
