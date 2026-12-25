import express from "express";
import {
  getSubscriptionStatus,
  subscribeToPlan,
  completeFreeTrial,
} from "../controllers/subscription.controller.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/status", protect, getSubscriptionStatus);
router.post("/subscribe", protect, subscribeToPlan);
router.post("/complete-trial", protect, completeFreeTrial);

export default router;
