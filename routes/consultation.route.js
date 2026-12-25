import express from "express";

import {
  createConsultation,
  getMyConsultations,
  getDoctorConsultations,
  getConsultationById,
  updateConsultation,
  completeConsultation,
} from "../controllers/consultation.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();


// Doctor creates consultation
router.post(
  "/",
  protect,
  authorizeRoles("doctor"),
  createConsultation
);


// Patient consultations
router.get(
  "/my",
  protect,
  authorizeRoles("patient"),
  getMyConsultations
);


// Doctor consultations
router.get(
  "/doctor",
  protect,
  authorizeRoles("doctor"),
  getDoctorConsultations
);


// Single consultation
router.get(
  "/:id",
  protect,
  getConsultationById
);


// Doctor updates consultation
router.put(
  "/:id",
  protect,
  authorizeRoles("doctor"),
  updateConsultation
);


// Doctor completes consultation
router.patch(
  "/:id/complete",
  protect,
  authorizeRoles("doctor"),
  completeConsultation
);

export default router;