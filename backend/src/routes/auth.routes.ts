import { Router } from "express";
import { loginController, meController } from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { validateBody } from "../middleware/validate.js";
import { loginSchema } from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/login", validateBody(loginSchema), loginController);
authRouter.get("/me", authenticate, meController);
