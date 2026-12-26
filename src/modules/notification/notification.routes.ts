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

// Sends a test push to any device token.
// Development: any logged-in user can call it (for app testing).
// Production: admin only, so normal users cannot push to other devices.
const pushDemoAccess = (req, res, next) =>
  process.env.NODE_ENV === "production"
    ? requireAdmin(req, res, next)
    : next();

r.get(
  "/sendpushdemo/:token",
  authMiddleware,
  pushDemoAccess,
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
