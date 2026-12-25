import {
  login,
  logout,
  register,
  getMe,
  forgotPassword,
  verifyResetOtp,
  resendResetOtp,
  resetPassword,
  verifyEmail,
  resendVerificationOtp,
} from "../controllers/auth.controller.js";
import express from "express";
import upload from "../middleware/upload.middleware.js";
const router = express.Router();

router.post("/register", upload.single("avatar"), register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", getMe);
router.post("/forgot-password", forgotPassword);
router.post("/verify-reset-otp", verifyResetOtp);
router.post("/resend-reset-otp", resendResetOtp);
router.post("/reset-password", resetPassword);
router.post("/reset-password/:token", resetPassword);
router.get("/verify-email/:token", verifyEmail);
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", resendVerificationOtp);

export default router;