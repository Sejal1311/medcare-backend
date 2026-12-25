import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";
import { io } from "../socket/socket.js";

// ==========================================
// HELPER: CHECK IF USER IS A PARTICIPANT
// ==========================================
const checkIsParticipant = async (conversation, userId) => {
  if (!conversation || !userId) return false;
  const userIdStr = userId.toString();

  let doctorProfileId = null;
  const docObj = await Doctor.findOne({ user: userId }).select("_id");
  if (docObj) doctorProfileId = docObj._id.toString();

  if (conversation.participants && conversation.participants.length > 0) {
    const found = conversation.participants.some((p) => {
      const pStr = (p._id || p).toString();
      return pStr === userIdStr || (doctorProfileId && pStr === doctorProfileId);
    });
    if (found) return true;
  }

  if (conversation.patient) {
    const pStr = (conversation.patient._id || conversation.patient).toString();
    if (pStr === userIdStr) return true;
  }

  if (conversation.doctor) {
    const dStr = (conversation.doctor._id || conversation.doctor).toString();
    if (dStr === userIdStr || (doctorProfileId && dStr === doctorProfileId)) {
      return true;
    }
  }

  return false;
};

// ==========================================
// HELPER: FIND RECEIVER USER ID
// ==========================================
const getReceiverUserId = async (conversation, senderUserId) => {
  const senderStr = senderUserId.toString();
  let senderDoctorProfileId = null;
  const docObj = await Doctor.findOne({ user: senderUserId }).select("_id");
  if (docObj) senderDoctorProfileId = docObj._id.toString();

  if (conversation.participants && conversation.participants.length > 0) {
    const other = conversation.participants.find((p) => {
      const pStr = (p._id || p).toString();
      return pStr !== senderStr && pStr !== senderDoctorProfileId;
    });

    if (other) {
      const otherStr = (other._id || other).toString();
      const targetDoc = await Doctor.findById(otherStr).select("user");
      return targetDoc ? targetDoc.user.toString() : otherStr;
    }
  }

  if (conversation.patient) {
    const patientStr = (conversation.patient._id || conversation.patient).toString();
    if (senderStr === patientStr) {
      if (conversation.doctor) {
        const docStr = (conversation.doctor._id || conversation.doctor).toString();
        const targetDoc = await Doctor.findById(docStr).select("user");
        return targetDoc ? targetDoc.user.toString() : docStr;
      }
    } else {
      return patientStr;
    }
  }

  return null;
};

// ==========================================
// GET OR CREATE CONVERSATION
// ==========================================
export const getOrCreateConversation = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const currentUserRole = req.user.role;

    const {
      doctorId,
      patientId: requestedPatientId,
      appointmentId,
      targetUserId,
      conversationType: requestedConvType,
    } = req.body;

    let targetUser = null;
    let appointmentObj = null;

    // Resolve targetUser from any provided identifier
    if (targetUserId) {
      targetUser = await User.findById(targetUserId);
      if (!targetUser) {
        const d = await Doctor.findById(targetUserId);
        if (d) targetUser = await User.findById(d.user);
      }
    } else if (doctorId) {
      targetUser = await User.findById(doctorId);
      if (!targetUser) {
        const d = await Doctor.findById(doctorId);
        if (d) targetUser = await User.findById(d.user);
      }
    } else if (requestedPatientId) {
      targetUser = await User.findById(requestedPatientId);
    } else if (appointmentId) {
      appointmentObj = await Appointment.findById(appointmentId);
      if (appointmentObj) {
        if (currentUserRole === "doctor") {
          targetUser = await User.findById(appointmentObj.patient);
        } else if (currentUserRole === "patient") {
          const d = await Doctor.findById(appointmentObj.doctor);
          if (d) targetUser = await User.findById(d.user);
        }
      }
    } else if (currentUserRole === "doctor" && requestedConvType === "doctor-admin") {
      targetUser = await User.findOne({ role: "admin" });
    }

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "Target participant not found",
      });
    }

    const senderRole = currentUserRole;
    const targetRole = targetUser.role;

    // Prevent self-chat
    if (currentUserId.toString() === targetUser._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "Cannot create a conversation with yourself",
      });
    }

    // STRICT ROLE PERMISSION MATRIX:
    // Admin <-> Doctor: Allowed
    // Doctor <-> Admin: Allowed
    // Doctor <-> Doctor: Allowed
    // Doctor <-> Patient: Allowed
    // Patient <-> Doctor: Allowed
    // Admin <-> Patient: FORBIDDEN
    // Patient <-> Admin: FORBIDDEN
    // Patient <-> Patient: FORBIDDEN
    // Admin <-> Admin: FORBIDDEN
    const isAllowed =
      (senderRole === "admin" && targetRole === "doctor") ||
      (senderRole === "doctor" && targetRole === "admin") ||
      (senderRole === "doctor" && targetRole === "doctor") ||
      (senderRole === "doctor" && targetRole === "patient") ||
      (senderRole === "patient" && targetRole === "doctor");

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: `Direct communication between ${senderRole} and ${targetRole} is not permitted.`,
      });
    }

    // Determine correct conversation type
    let determinedConvType = "general";
    if (
      (senderRole === "admin" && targetRole === "doctor") ||
      (senderRole === "doctor" && targetRole === "admin")
    ) {
      determinedConvType = "doctor-admin";
    } else if (senderRole === "doctor" && targetRole === "doctor") {
      determinedConvType = "doctor-doctor";
    } else if (
      (senderRole === "doctor" && targetRole === "patient") ||
      (senderRole === "patient" && targetRole === "doctor")
    ) {
      determinedConvType = "patient-doctor";
    }

    const participants = [currentUserId, targetUser._id];

    let patientId = null;
    let doctorIdRef = null;
    if (determinedConvType === "patient-doctor") {
      patientId = senderRole === "patient" ? currentUserId : targetUser._id;
      doctorIdRef = senderRole === "doctor" ? currentUserId : targetUser._id;
    }

    let conversation = await Conversation.findOne({
      participants: { $all: participants },
      conversationType: determinedConvType,
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants,
        patient: patientId,
        doctor: doctorIdRef,
        appointment: appointmentObj ? appointmentObj._id : null,
        conversationType: determinedConvType,
        lastMessageAt: new Date(),
      });
    } else {
      if (!conversation.participants || conversation.participants.length < 2) {
        conversation.participants = participants;
        await conversation.save();
      }
    }

    conversation = await Conversation.findById(conversation._id)
      .populate("participants", "fullName email avatar role specialty")
      .populate("doctor", "fullName email avatar specialty")
      .populate("patient", "fullName email avatar phone")
      .populate("appointment");

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (error) {
    console.error("Get/Create conversation error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create conversation",
    });
  }
};

// ==========================================
// GET MY CONVERSATIONS
// ==========================================
export const getMyConversations = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;
    const { type } = req.query;

    const doctorProfile = await Doctor.findOne({ user: userId }).select("_id");
    const doctorProfileId = doctorProfile ? doctorProfile._id : null;

    const query = {
      $or: [
        { participants: userId },
        { patient: userId },
        { doctor: userId },
        ...(doctorProfileId ? [{ doctor: doctorProfileId }] : []),
      ],
    };

    if (type) {
      query.conversationType = type;
    }

    const conversations = await Conversation.find(query)
      .populate("participants", "fullName email avatar role specialty")
      .populate("doctor", "fullName email avatar specialty")
      .populate("patient", "fullName email avatar phone")
      .populate("appointment")
      .sort({
        lastMessageAt: -1,
        updatedAt: -1,
      });

    // SECURITY: Filter out unauthorized conversations (e.g. legacy Admin <-> Patient chats)
    const authorizedConversations = conversations.filter((conv) => {
      const participantRoles = (conv.participants || []).map((p) => p.role);
      // Admin must never have direct conversation with a patient
      if (userRole === "admin" && participantRoles.includes("patient")) {
        return false;
      }
      // Patient must never have direct conversation with an admin
      if (userRole === "patient" && participantRoles.includes("admin")) {
        return false;
      }
      return true;
    });

    const conversationsWithUnread = await Promise.all(
      authorizedConversations.map(async (conv) => {
        const unreadCount = await Message.countDocuments({
          conversation: conv._id,
          receiver: userId,
          isRead: false,
        });

        const convObj = conv.toObject();
        convObj.unreadCount = unreadCount;
        return convObj;
      })
    );

    return res.status(200).json({
      success: true,
      conversations: conversationsWithUnread,
    });
  } catch (error) {
    console.error("Get conversations error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversations",
    });
  }
};

// ==========================================
// GET DOCTOR <-> ADMIN & DOCTOR <-> DOCTOR CONTACTS LIST
// ==========================================
export const getAdminDoctorContacts = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const currentUserRole = req.user.role;

    let targetUsers = [];

    if (currentUserRole === "doctor") {
      // Return Admins AND other approved Doctor colleagues
      const admins = await User.find({ role: "admin" }).select(
        "fullName email avatar role"
      );
      const otherDoctors = await User.find({
        role: "doctor",
        _id: { $ne: currentUserId },
        isApproved: true,
      }).select("fullName email avatar role specialty");

      targetUsers = [...admins, ...otherDoctors];
    } else if (currentUserRole === "admin") {
      // Admins only communicate with doctors
      targetUsers = await User.find({ role: "doctor" }).select(
        "fullName email avatar role specialty"
      );
    } else {
      return res.status(403).json({
        success: false,
        message: "Patients cannot access admin support or doctor colleague contacts",
      });
    }

    const contacts = await Promise.all(
      targetUsers.map(async (target) => {
        const convType = target.role === "admin" ? "doctor-admin" : "doctor-doctor";
        const conv = await Conversation.findOne({
          participants: { $all: [currentUserId, target._id] },
          conversationType: convType,
        });

        return {
          targetUser: target,
          conversationId: conv?._id || null,
          lastMessage: conv?.lastMessage || "",
          lastMessageAt: conv?.lastMessageAt || null,
        };
      })
    );

    return res.status(200).json({
      success: true,
      contacts,
    });
  } catch (error) {
    console.error("Get admin-doctor contacts error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch support contacts",
    });
  }
};

// ==========================================
// GET ELIGIBLE CONTACTS (PATIENTS FOR DOCTOR / DOCTORS FOR PATIENT)
// ==========================================
export const getEligibleContacts = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;

    if (userRole === "patient") {
      const appointments = await Appointment.find({
        patient: userId,
        status: { $nin: ["cancelled", "rejected"] },
      })
        .populate({
          path: "doctor",
          populate: { path: "user", select: "fullName email avatar specialty" },
          select: "specialty clinicName user",
        })
        .sort({ appointmentDate: -1 });

      const doctorsMap = new Map();

      for (const appt of appointments) {
        if (!appt.doctor || !appt.doctor.user) continue;
        const doctorUserId = appt.doctor.user._id.toString();

        if (!doctorsMap.has(doctorUserId)) {
          doctorsMap.set(doctorUserId, {
            doctorId: appt.doctor._id,
            doctorUserId: appt.doctor.user._id,
            doctor: {
              _id: appt.doctor._id,
              fullName: appt.doctor.user.fullName,
              email: appt.doctor.user.email,
              avatar: appt.doctor.user.avatar,
              specialty:
                appt.doctor.specialty ||
                appt.doctor.user.specialty ||
                "Specialist",
            },
            appointment: {
              _id: appt._id,
              appointmentDate: appt.appointmentDate,
              startTime: appt.startTime,
              endTime: appt.endTime,
              status: appt.status,
            },
          });
        }
      }

      if (doctorsMap.size === 0) {
        const allDoctors = await User.find({ role: "doctor", isApproved: true }).select(
          "fullName email avatar specialty"
        );
        for (const doc of allDoctors) {
          const docObj = await Doctor.findOne({ user: doc._id });
          doctorsMap.set(doc._id.toString(), {
            doctorId: docObj ? docObj._id : doc._id,
            doctorUserId: doc._id,
            doctor: {
              _id: docObj ? docObj._id : doc._id,
              fullName: doc.fullName,
              email: doc.email,
              avatar: doc.avatar,
              specialty: doc.specialty || "Specialist",
            },
            appointment: null,
          });
        }
      }

      const contacts = await Promise.all(
        Array.from(doctorsMap.values()).map(async (item) => {
          const conv = await Conversation.findOne({
            $or: [
              { participants: { $all: [userId, item.doctorUserId] } },
              { patient: userId, doctor: item.doctorUserId },
              { patient: userId, doctor: item.doctorId },
            ],
          });

          return {
            ...item,
            conversationId: conv?._id || null,
            lastMessage: conv?.lastMessage || "",
            lastMessageAt: conv?.lastMessageAt || null,
          };
        })
      );

      return res.status(200).json({
        success: true,
        contacts,
      });
    }

    if (userRole === "doctor") {
      const doctorProfile = await Doctor.findOne({ user: userId });
      const doctorProfileId = doctorProfile ? doctorProfile._id : null;

      const appointments = await Appointment.find({
        ...(doctorProfile ? { doctor: doctorProfile._id } : {}),
        status: { $nin: ["cancelled", "rejected"] },
      })
        .populate("patient", "fullName email phone avatar")
        .sort({ appointmentDate: -1 });

      const patientsMap = new Map();

      for (const appt of appointments) {
        if (!appt.patient) continue;
        const patientId = appt.patient._id.toString();

        if (!patientsMap.has(patientId)) {
          patientsMap.set(patientId, {
            patientId: appt.patient._id,
            patient: {
              _id: appt.patient._id,
              fullName: appt.patient.fullName,
              email: appt.patient.email,
              phone: appt.patient.phone,
              avatar: appt.patient.avatar,
            },
            appointment: {
              _id: appt._id,
              appointmentDate: appt.appointmentDate,
              startTime: appt.startTime,
              endTime: appt.endTime,
              status: appt.status,
            },
          });
        }
      }

      const activeConvs = await Conversation.find({
        $or: [
          { participants: userId },
          { doctor: userId },
          ...(doctorProfileId ? [{ doctor: doctorProfileId }] : []),
        ],
        conversationType: "patient-doctor",
      }).populate("patient", "fullName email phone avatar");

      for (const conv of activeConvs) {
        if (conv.patient && !patientsMap.has(conv.patient._id.toString())) {
          patientsMap.set(conv.patient._id.toString(), {
            patientId: conv.patient._id,
            patient: {
              _id: conv.patient._id,
              fullName: conv.patient.fullName,
              email: conv.patient.email,
              phone: conv.patient.phone,
              avatar: conv.patient.avatar,
            },
            appointment: null,
          });
        }
      }

      const contacts = await Promise.all(
        Array.from(patientsMap.values()).map(async (item) => {
          const conv = await Conversation.findOne({
            $or: [
              { participants: { $all: [userId, item.patientId] } },
              { doctor: userId, patient: item.patientId },
              ...(doctorProfileId ? [{ doctor: doctorProfileId, patient: item.patientId }] : []),
            ],
          });

          return {
            ...item,
            conversationId: conv?._id || null,
            lastMessage: conv?.lastMessage || "",
            lastMessageAt: conv?.lastMessageAt || null,
          };
        })
      );

      return res.status(200).json({
        success: true,
        contacts,
      });
    }

    return res.status(400).json({
      success: false,
      message: "Invalid role for contacts",
    });
  } catch (error) {
    console.error("Get eligible contacts error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch eligible contacts",
    });
  }
};

// ==========================================
// GET CONVERSATION BY ID
// ==========================================
export const getConversationById = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const conversation = await Conversation.findById(id)
      .populate("participants", "fullName email avatar role specialty")
      .populate("doctor", "fullName email avatar")
      .populate("patient", "fullName email avatar");

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isParticipant = await checkIsParticipant(conversation, userId);

    if (!isParticipant && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Not authorized to access this conversation",
      });
    }

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (error) {
    console.error("Get conversation error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversation",
    });
  }
};

// ==========================================
// GET CONVERSATION MESSAGES
// ==========================================
export const getConversationMessages = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const conversation = await Conversation.findById(id);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isParticipant = await checkIsParticipant(conversation, userId);

    if (!isParticipant && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Not authorized to view messages",
      });
    }

    const messages = await Message.find({ conversation: id })
      .populate("sender", "fullName email avatar role")
      .populate("receiver", "fullName email avatar role")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("Get messages error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch messages",
    });
  }
};

// ==========================================
// SEND MESSAGE
// ==========================================
export const sendMessage = async (req, res) => {
  try {
    const {
      conversationId,
      message,
      messageType = "text",
      attachments = [],
    } = req.body;

    const senderId = req.user._id;

    if (!conversationId) {
      return res.status(400).json({
        success: false,
        message: "Conversation is required",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isParticipant = await checkIsParticipant(conversation, senderId);

    if (!isParticipant && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to send messages in this conversation",
      });
    }

    await conversation.populate("participants", "role");
    const participantRoles = (conversation.participants || []).map((p) => p.role);
    if (participantRoles.includes("admin") && participantRoles.includes("patient")) {
      return res.status(403).json({
        success: false,
        message: "Direct communication between Admin and Patient is forbidden.",
      });
    }

    if (conversation.status === "closed") {
      return res.status(400).json({
        success: false,
        message: "This conversation is closed",
      });
    }

    if (messageType === "text" && !message?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty",
      });
    }

    const receiverId = (await getReceiverUserId(conversation, senderId)) || senderId;

    const newMessage = await Message.create({
      conversation: conversationId,
      sender: senderId,
      receiver: receiverId,
      message: messageType === "text" ? message.trim() : message || "",
      messageType,
      attachments,
    });

    conversation.lastMessage = newMessage.message;
    conversation.lastMessageAt = newMessage.createdAt;
    await conversation.save();

    await newMessage.populate([
      { path: "sender", select: "fullName avatar role specialty" },
      { path: "receiver", select: "fullName avatar role specialty" },
    ]);

    if (io) {
      io.to(`conversation:${conversationId}`)
        .to(`user:${receiverId}`)
        .to(`user:${senderId}`)
        .emit("chat:message", newMessage);
    }

    return res.status(201).json({
      success: true,
      message: newMessage,
    });
  } catch (error) {
    console.error("SEND MESSAGE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// MARK MESSAGE AS READ
// ==========================================
export const markMessageAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const message = await Message.findById(id);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const userId = req.user._id.toString();

    if (message.receiver.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to mark this message as read",
      });
    }

    message.isRead = true;
    message.readAt = new Date();
    await message.save();

    return res.status(200).json({
      success: true,
      message,
    });
  } catch (error) {
    console.error("MARK MESSAGE AS READ ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// MARK CONVERSATION AS READ
// ==========================================
export const markConversationAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const conversation = await Conversation.findById(id);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isParticipant = await checkIsParticipant(conversation, userId);

    if (!isParticipant && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to access this conversation",
      });
    }

    await Message.updateMany(
      {
        conversation: id,
        receiver: userId,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: "Conversation messages marked as read",
    });
  } catch (error) {
    console.error("MARK CONVERSATION AS READ ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// CLOSE CONVERSATION
// ==========================================
export const closeConversation = async (req, res) => {
  try {
    const { id } = req.params;
    const conversation = await Conversation.findById(id);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    conversation.status = "closed";
    await conversation.save();

    return res.status(200).json({
      success: true,
      message: "Conversation closed successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};