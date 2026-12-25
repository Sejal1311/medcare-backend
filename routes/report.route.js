import express from "express";

import {
  createReport,
  getMyReports,
  getDoctorReports,
  getReportById,
  updateReport,
  deleteReport,
} from "../controllers/report.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import upload from "../middleware/upload.middleware.js";

const router = express.Router();


// Doctor uploads report
router.post(
  "/",
  protect,
  authorizeRoles("doctor"),
  upload.single("report"),
  createReport
);


// Patient reports
router.get(
  "/my",
  protect,
  authorizeRoles("patient"),
  getMyReports
);


// Doctor reports
router.get(
  "/doctor",
  protect,
  authorizeRoles("doctor"),
  getDoctorReports
);


// Single report
router.get(
  "/:id",
  protect,
  getReportById
);


// Doctor updates report
router.put(
  "/:id",
  protect,
  authorizeRoles("doctor"),
  upload.single("report"),
  updateReport
);


// Doctor/Admin deletes report
router.delete(
  "/:id",
  protect,
  authorizeRoles("doctor", "admin"),
  deleteReport
);

export default router;