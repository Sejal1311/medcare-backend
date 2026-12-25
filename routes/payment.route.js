import express from "express";

import {
  createPayment,
  getMyPayments,
  getPaymentById,
  updatePaymentStatus,
} from "../controllers/payment.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();


// Patient creates payment
router.post(
  "/",
  protect,
  authorizeRoles("patient"),
  createPayment
);


// Patient payments
router.get(
  "/my",
  protect,
  authorizeRoles("patient"),
  getMyPayments
);


// Single payment
router.get(
  "/:id",
  protect,
  getPaymentById
);


// Admin updates payment status
router.patch(
  "/:id/status",
  protect,
  authorizeRoles("admin"),
  updatePaymentStatus
);

export default router;