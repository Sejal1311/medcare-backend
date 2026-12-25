import express from "express";

import {
  getProfile,
  updateProfile,
  getUserById,
  updateUser,
  deleteUser,
  blockUser,
  unblockUser,
} from "../controllers/user.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import upload from "../middleware/upload.middleware.js";

const router = express.Router();


// Logged-in user's profile
router.get(
  "/profile",
  protect,
  getProfile
);


// Logged-in user update profile
router.put(
  "/profile",
  protect,
  upload.single("avatar"),
  updateProfile
);


// Get any user
router.get(
  "/:id",
  protect,
  getUserById
);


// Admin update user
router.put(
  "/:id",
  protect,
  authorizeRoles("admin"),
  upload.single("avatar"),
  updateUser
);


// Admin delete user
router.delete(
  "/:id",
  protect,
  authorizeRoles("admin"),
  deleteUser
);


// Admin block user
router.patch(
  "/:id/block",
  protect,
  authorizeRoles("admin"),
  blockUser
);


// Admin unblock user
router.patch(
  "/:id/unblock",
  protect,
  authorizeRoles("admin"),
  unblockUser
);

export default router;