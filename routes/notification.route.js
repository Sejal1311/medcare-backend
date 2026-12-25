import express from "express";

import {
  getNotifications,
  getUnreadNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "../controllers/notification.controller.js";

import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();


// Get all notifications
router.get(
  "/",  
  protect,
  getNotifications
);


// Get unread notifications
router.get(
  "/unread",
  protect,
  getUnreadNotifications
);

// router.post("/", protect, createNotification);

// Mark one as read
router.patch(
  "/:id/read",
  protect,
  markNotificationAsRead
);


// Mark all as read
router.patch(
  "/read-all",
  protect,
  markAllNotificationsAsRead
);


// Delete notification
router.delete(
  "/:id",
  protect,
  deleteNotification
);

export default router;