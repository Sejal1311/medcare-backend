import express from "express";

import {
  getDashboard,
  getAllUsers,
  getAllDoctors,
  getAllPatients,
  toggleUserBlock,
  approveDoctor,
  rejectDoctor,
  updateDoctorStatus,
  deleteUser,
  getAllAppointments,
  getAnalytics,
  getAuditLogs,
  getAdminConversations,
} from "../controllers/admin.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();

// All admin routes require admin
router.use(protect, authorizeRoles("admin"));

// Dashboard & Analytics
router.get("/dashboard", getDashboard);
router.get("/analytics", getAnalytics);

// User Management
router.get("/users", getAllUsers);
router.get("/patients", getAllPatients);
router.patch("/users/:id/block", toggleUserBlock);
router.delete("/users/:id", deleteUser);

// Doctor Management
router.get("/doctors", getAllDoctors);
router.patch("/doctors/:id/approve", approveDoctor);
router.patch("/doctors/:id/reject", rejectDoctor);
router.patch("/doctors/:id/status", updateDoctorStatus);

// Appointment Management
router.get("/appointments", getAllAppointments);

// Audit & Monitoring
router.get("/audit-logs", getAuditLogs);

// Live Chat Oversight
router.get("/conversations", getAdminConversations);

export default router;