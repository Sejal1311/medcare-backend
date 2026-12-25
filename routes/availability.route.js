import express from "express";

import {
  getDoctorAvailability,
  createAvailability,
  updateAvailability,
  deleteAvailability,
   saveWeeklyAvailability,
} from "../controllers/availability.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();


// Get doctor's availability
router.get(
  "/doctor/:doctorId",
  getDoctorAvailability
);


// Doctor creates availability
router.post(
  "/",
  protect,
  authorizeRoles("doctor"),
  createAvailability
);

// weekly availability
router.put(
  "/weekly",
  protect,
  authorizeRoles("doctor"),
  saveWeeklyAvailability
);

// Doctor/Admin updates availability
router.put(
  "/:id",
  protect,
  authorizeRoles("doctor", "admin"),
  updateAvailability
);


// Doctor/Admin deletes availability
router.delete(
  "/:id",
  protect,
  authorizeRoles("doctor", "admin"),
  deleteAvailability
);

export default router;