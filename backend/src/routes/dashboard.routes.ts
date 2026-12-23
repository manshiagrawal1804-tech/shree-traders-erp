
import { Router } from "express";
import { getDashboard } from "../controllers/dashboard.controller.js";
import { authenticate } from "../middleware/authenticate.js";

const dashboardRouter = Router();

dashboardRouter.get("/", authenticate, getDashboard);

export { dashboardRouter };
