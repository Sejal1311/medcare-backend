import express from "express";
import {
  getMyMedicalRecords,
  createMedicalRecord,
  getMedicalRecordById,
  deleteMedicalRecord,
} from "../controllers/medicalRecord.controller.js";
import { protect } from "../middleware/auth.middleware.js"; // Or your auth guard
import upload from "../middleware/multer.js"; // Multer file upload instance

const router = express.Router();

// ==========================================
// IMPORTANT: /my MUST be placed BEFORE /:id
// ==========================================
router.get("/my", protect, getMyMedicalRecords);
router.get("/", protect, getMyMedicalRecords); // Fallback so both / and /my work

router.post("/", protect, upload.single("file"), createMedicalRecord);

router.get("/:id", protect, getMedicalRecordById);
router.delete("/:id", protect, deleteMedicalRecord);

export default router;