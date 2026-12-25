import express from "express";

import {
  getSpecializations,
  getSpecializationById,
  createSpecialization,
  updateSpecialization,
  deleteSpecialization,
} from "../controllers/specialization.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import upload from "../middleware/upload.middleware.js";

const router = express.Router();


// Public
router.get("/", getSpecializations);

router.get("/:id", getSpecializationById);


// Admin
router.post(
  "/",
  protect,
  authorizeRoles("admin"),
  upload.single("icon"),
  createSpecialization
);

router.put(
  "/:id",
  protect,
  authorizeRoles("admin"),
  upload.single("icon"),
  updateSpecialization
);

router.delete(
  "/:id",
  protect,
  authorizeRoles("admin"),
  deleteSpecialization
);

export default router;