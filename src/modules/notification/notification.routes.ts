import { Router } from "express";
import * as C from "./notification.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireAdmin } from "../../middlewares/admin.middleware";
import {
  validate,
  validateParams,
  validateQuery,
} from "../../middlewares/validation.middleware";
import {
  filterNotificationsSchema,
  notificationIdSchema,
  pushDemoSchema,
} from "./notification.validation";
const r = Router();

// Admin only: sends a test push to any device token
r.get(
  "/sendpushdemo/:token",
  authMiddleware,
  requireAdmin,
  validateQuery(pushDemoSchema),
  C.sendpushdemo
);

r.get("/", authMiddleware, validate(filterNotificationsSchema), C.index);
r.put(
  "/read/:id",
  authMiddleware,
  validateParams(notificationIdSchema),
  C.markRead
);
r.put("/read-all", authMiddleware, C.markAllRead);
r.delete(
  "/:id",
  authMiddleware,
  validateParams(notificationIdSchema),
  C.remove
);

export default r;
