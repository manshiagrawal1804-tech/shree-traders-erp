
import type { AuthenticatedUser } from "./domain.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthenticatedUser;
  }
}
