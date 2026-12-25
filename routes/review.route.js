import express from "express";

import {
  createReview,
  getDoctorReviews,
  getMyReviews,
  updateReview,
  deleteReview,
} from "../controllers/review.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();


// Patient creates review
router.post(
  "/",
  protect,
  authorizeRoles("patient"),
  createReview
);


// Doctor reviews
router.get(
  "/doctor/:doctorId",
  getDoctorReviews
);


// Patient's reviews
router.get(
  "/my",
  protect,
  authorizeRoles("patient"),
  getMyReviews
);


// Patient updates review
router.put(
  "/:id",
  protect,
  authorizeRoles("patient"),
  updateReview
);


// Patient/Admin deletes review
router.delete(
  "/:id",
  protect,
  authorizeRoles("patient", "admin"),
  deleteReview
);

export default router;