import express from "express";

import {
  getOrCreateConversation,
  getMyConversations,
  getEligibleContacts,
  getAdminDoctorContacts,
  getConversationById,
  getConversationMessages,
  sendMessage,
  markMessageAsRead,
  markConversationAsRead,
  closeConversation,
} from "../controllers/chat.controller.js";

import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

// ==========================================
// CONVERSATIONS & CONTACTS
// ==========================================

// Get eligible chat contacts (doctors for patient, patients for doctor)
router.get("/contacts", protect, getEligibleContacts);

// Get admin-doctor support contacts
router.get("/support-contacts", protect, getAdminDoctorContacts);

// Get or create conversation
router.post("/conversation", protect, getOrCreateConversation);

// Get all my conversations
router.get("/conversations", protect, getMyConversations);

// Get single conversation
router.get("/conversation/:id", protect, getConversationById);

// ==========================================
// MESSAGES
// ==========================================

// Get conversation messages
router.get("/conversation/:id/messages", protect, getConversationMessages);

// Send message
router.post("/message", protect, sendMessage);

// Mark single message as read
router.patch("/message/:id/read", protect, markMessageAsRead);

// Mark all conversation messages as read
router.patch("/conversation/:id/read", protect, markConversationAsRead);

// ==========================================
// CONVERSATION STATUS
// ==========================================

// Close conversation
router.patch("/conversation/:id/close", protect, closeConversation);

export default router;
