import express from "express";

import {
  createFAQ,
  getFAQs,
  getFAQById,
  updateFAQ,
  deleteFAQ,
  toggleFAQ,
} from "../controllers/faq.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();


// Public
router.get("/", getFAQs);

router.get("/:id", getFAQById);


// Admin
router.post(
  "/",
  protect,
  authorizeRoles("admin"),
  createFAQ
);

router.put(
  "/:id",
  protect,
  authorizeRoles("admin"),
  updateFAQ
);

router.delete(
  "/:id",
  protect,
  authorizeRoles("admin"),
  deleteFAQ
);

router.patch(
  "/:id/toggle",
  protect,
  authorizeRoles("admin"),
  toggleFAQ
);

export default router;