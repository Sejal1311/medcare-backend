import express from "express";

import {
  createAppointment,
  getMyAppointments,
  getDoctorAppointments,
  getAppointmentById,
  updateAppointmentStatus,
  cancelAppointment,
  deleteAppointment,
  getDoctorDashboard,
  getAppointmentAgoraToken,
} from "../controllers/appointment.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();


// Patient books appointment
router.post(
  "/",
  protect,
  authorizeRoles("patient"),
  createAppointment
);

// doctor dashboard
router.get(
  "/doctor/dashboard",
  protect,
  authorizeRoles("doctor"),
  getDoctorDashboard
);


// Patient appointments
router.get(
  "/my",
  protect,
  authorizeRoles("patient"),
  getMyAppointments
);


// Doctor appointments
router.get(
  "/doctor",
  protect,
  authorizeRoles("doctor"),
  getDoctorAppointments
);


// Single appointment
router.get(
  "/:id",
  protect,
  getAppointmentById
);

// Agora Token for Video Consultation
router.get(
  "/:id/agora-token",
  protect,
  getAppointmentAgoraToken
);


// Doctor/Admin update status
router.patch(
  "/:id/status",
  protect,
  authorizeRoles("doctor", "admin"),
  updateAppointmentStatus
);


// Patient/Doctor/Admin cancel
router.patch(
  "/:id/cancel",
  protect,
  authorizeRoles(
    "patient",
    "doctor",
    "admin"
  ),
  cancelAppointment
);


// Admin delete
router.delete(
  "/:id",
  protect,
  authorizeRoles("admin"),
  deleteAppointment
);

export default router;