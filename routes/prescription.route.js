import express from "express";

import {
  createPrescription,
  getMyPrescriptions,
  getDoctorPrescriptions,
  getPrescriptionById,
  updatePrescription,
  deletePrescription,
  requestRefillController,
} from "../controllers/prescription.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();


// Doctor creates prescription
router.post(
  "/",
  protect,
  authorizeRoles("doctor"),
  createPrescription
);


// Patient prescriptions
router.get(
  "/my",
  protect,
  authorizeRoles("patient"),
  getMyPrescriptions
);


// Doctor prescriptions
router.get(
  "/doctor",
  protect,
  authorizeRoles("doctor"),
  getDoctorPrescriptions
);


// Single prescription
router.get(
  "/:id",
  protect,
  getPrescriptionById
);


// Doctor updates prescription
router.put(
  "/:id",
  protect,
  authorizeRoles("doctor"),
  updatePrescription
);


// Doctor/Admin deletes prescription
router.delete(
  "/:id",
  protect,
  authorizeRoles("doctor", "admin"),
  deletePrescription
);

router.patch("/:id/refill", protect, requestRefillController);

export default router;