
import { Router } from "express";
import { authRouter } from "./auth.routes.js";
import { customerRouter } from "./customer.routes.js";
import { healthRouter } from "./health.routes.js";
import { productRouter } from "./product.routes.js";
import { salesOrderRouter } from "./salesOrder.routes.js";
import { invoiceRouter } from "./invoice.routes.js";
import { dashboardRouter } from "./dashboard.routes.js";

const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/customers", customerRouter);
apiRouter.use("/products", productRouter);
apiRouter.use("/sales-orders", salesOrderRouter);
apiRouter.use("/invoices", invoiceRouter);
apiRouter.use("/dashboard", dashboardRouter);

export { apiRouter };
