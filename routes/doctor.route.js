import express from "express";

import {
  getDoctors,
  getDoctorById,
  getDoctorProfile,
  updateDoctorProfile,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  approveDoctor,
  rejectDoctor,
} from "../controllers/doctor.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import upload from "../middleware/upload.middleware.js";

const router = express.Router();


// Public doctor listing
router.get(
  "/",
  getDoctors
);

// Doctor's own profile
router.get(
  "/profile/me",
  protect,
  authorizeRoles("doctor"),
  getDoctorProfile
);


// Doctor update own profile
router.put(
  "/profile/me",
  protect,
  authorizeRoles("doctor"),
  upload.single("avatar"),
  updateDoctorProfile
);

// Public doctor details
router.get(
  "/:id",
  getDoctorById
);


 


 


// Admin create doctor
router.post(
  "/",
  protect,
  authorizeRoles("admin"),
  upload.single("avatar"),
  createDoctor
);


// Admin update doctor
router.put(
  "/:id",
  protect,
  authorizeRoles("admin"),
  upload.single("avatar"),
  updateDoctor
);


// Admin delete doctor
router.delete(
  "/:id",
  protect,
  authorizeRoles("admin"),
  deleteDoctor
);


// Admin approve doctor
router.patch(
  "/:id/approve",
  protect,
  authorizeRoles("admin"),
  approveDoctor
);


// Admin reject doctor
router.patch(
  "/:id/reject",
  protect,
  authorizeRoles("admin"),
  rejectDoctor
);


export default router;