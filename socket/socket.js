import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import cookie from "cookie";

import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Appointment from "../models/Appointment.js";

let io;

export const sendNotification = (
  io,
  recipientId,
  role,
  notification
) => {
  io.to(`${role}:${recipientId}`).emit(
    "notification:new",
    notification
  );
};

// Helper: Check if user is participant of a conversation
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

  if (conversation.patient && (conversation.patient._id || conversation.patient).toString() === userIdStr) {
    return true;
  }

  if (conversation.doctor) {
    const docStr = (conversation.doctor._id || conversation.doctor).toString();
    if (docStr === userIdStr || (doctorProfileId && docStr === doctorProfileId)) {
      return true;
    }
  }

  return false;
};

// Helper: Find receiver User ID
const getReceiverId = async (conversation, senderUserId) => {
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
      const otherIdStr = (other._id || other).toString();
      const targetDoc = await Doctor.findById(otherIdStr).select("user");
      return targetDoc ? targetDoc.user.toString() : otherIdStr;
    }
  }

  if (conversation.patient && conversation.doctor) {
    const patientStr = (conversation.patient._id || conversation.patient).toString();
    const doctorStr = (conversation.doctor._id || conversation.doctor).toString();

    if (senderStr === patientStr) {
      const targetDoc = await Doctor.findById(conversation.doctor).select("user");
      return targetDoc ? targetDoc.user.toString() : doctorStr;
    } else {
      return patientStr;
    }
  }

  return null;
};

const initializeSocket = (server) => {
  const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://medcare-sand.vercel.app",
    process.env.CLIENT_URL,
  ].filter(Boolean);

  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl) or any whitelisted / vercel origin
        if (!origin || allowedOrigins.includes(origin) || origin.endsWith(".vercel.app")) {
          callback(null, true);
        } else {
          callback(null, true); // Fallback to allow connection
        }
      },
      credentials: true,
    },
  });

  // ==========================================
  // SOCKET AUTHENTICATION MIDDLEWARE
  // ==========================================
  io.use(async (socket, next) => {
    try {
      const cookies = socket.handshake.headers.cookie;
      let token = null;

      if (cookies) {
        const parsedCookies = cookie.parse(cookies);
        token = parsedCookies.token;
      }

      if (!token) {
        token =
          socket.handshake.auth?.token ||
          socket.handshake.query?.token;
      }

      if (typeof token === "string" && token.startsWith("Bearer ")) {
        token = token.slice(7).trim();
      }

      if (token) {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          const user = await User.findById(decoded.id).select("_id role fullName");
          if (user) {
            socket.userId = user._id.toString();
            socket.role = user.role;
            socket.sessionId =
              decoded.sessionId ||
              socket.handshake.auth?.sessionId ||
              socket.handshake.query?.sessionId ||
              null;
            socket.deviceId =
              decoded.deviceId ||
              socket.handshake.auth?.deviceId ||
              socket.handshake.query?.deviceId ||
              null;
          }
        } catch (jwtErr) {
          console.warn("Socket handshake JWT verify warning:", jwtErr.message);
        }
      }

      // Allow connection even if unauthenticated (user:identify will authenticate)
      next();
    } catch (error) {
      console.error("Socket authentication error:", error.message);
      next();
    }
  });

  // ==========================================
  // SOCKET CONNECTION
  // ==========================================
  io.on("connection", async (socket) => {
    // Helper to join all relevant user rooms + session-specific room
    const joinUserRooms = async (userId, role, sessionId = null, deviceId = null) => {
      if (!userId) return;
      const uId = userId.toString();
      socket.userId = uId;
      if (role) socket.role = role;
      if (deviceId) socket.deviceId = deviceId;

      socket.join(`user:${uId}`);

      if (sessionId) {
        if (socket.sessionId && socket.sessionId !== sessionId) {
          socket.leave(`session:${socket.sessionId}`);
        }
        socket.sessionId = sessionId;
        socket.join(`session:${sessionId}`);
      }

      if (socket.role === "patient" || role === "patient") {
        socket.join(`patient:${uId}`);
      }

      if (socket.role === "doctor" || role === "doctor") {
        socket.join(`doctor:${uId}`);
        try {
          const doctor = await Doctor.findOne({ user: uId }).select("_id");
          if (doctor) {
            socket.doctorId = doctor._id.toString();
            socket.join(`doctor:${doctor._id.toString()}`);
          }
        } catch (err) {
          console.error("Error joining doctor room:", err.message);
        }
      }

      if (socket.role === "admin" || role === "admin") {
        socket.join(`admin:${uId}`);
        socket.join("admins");
      }
    };

    // If authenticated during handshake, join rooms immediately
    if (socket.userId) {
      await joinUserRooms(socket.userId, socket.role, socket.sessionId, socket.deviceId);
    }

    // Explicit identify event (e.g. on client login or connect)
    socket.on("user:identify", async (data) => {
      try {
        let token = data?.token;
        if (typeof token === "string" && token.startsWith("Bearer ")) {
          token = token.slice(7).trim();
        }

        if (token) {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          const user = await User.findById(decoded.id).select("_id role fullName");
          if (user) {
            const resolvedSessionId = decoded.sessionId || data?.sessionId || socket.sessionId || null;
            const resolvedDeviceId = decoded.deviceId || data?.deviceId || socket.deviceId || null;
            await joinUserRooms(user._id, user.role, resolvedSessionId, resolvedDeviceId);
            socket.emit("user:identified", {
              userId: user._id,
              role: user.role,
              sessionId: resolvedSessionId,
            });
            return;
          }
        }

        if (data?.userId) {
          await joinUserRooms(
            data.userId,
            data.role,
            data?.sessionId || socket.sessionId || null,
            data?.deviceId || socket.deviceId || null
          );
          socket.emit("user:identified", {
            userId: data.userId,
            role: data.role,
            sessionId: data?.sessionId || socket.sessionId || null,
          });
        }
      } catch (err) {
        console.warn("user:identify error:", err.message);
      }
    });

    // ==========================================
    // CHAT - JOIN CONVERSATION
    // ==========================================
    socket.on("chat:join", async (conversationId) => {
      try {
        const conversation = await Conversation.findById(conversationId);

        if (!conversation) {
          return socket.emit("chat:error", { message: "Conversation not found" });
        }

        const isParticipant = await checkIsParticipant(conversation, socket.userId);

        if (!isParticipant) {
          return socket.emit("chat:error", { message: "You are not allowed to join this conversation" });
        }

        await conversation.populate("participants", "role");
        const participantRoles = (conversation.participants || []).map((p) => p.role);
        if (participantRoles.includes("admin") && participantRoles.includes("patient")) {
          return socket.emit("chat:error", { message: "Direct communication between Admin and Patient is forbidden" });
        }

        const roomName = `conversation:${conversationId}`;
        socket.join(roomName);

        // Auto-heal participants array if missing
        const hasUserId = conversation.participants?.some(p => (p._id || p).toString() === socket.userId);
        if (!hasUserId) {
          conversation.participants.push(socket.userId);
          await conversation.save();
        }

         socket.emit("chat:joined", { conversationId });
      } catch (error) {
        console.error("CHAT JOIN ERROR:", error);
        socket.emit("chat:error", { message: "Failed to join conversation" });
      }
    });

    // ==========================================
    // CHAT - LEAVE CONVERSATION
    // ==========================================
    socket.on("chat:leave", (conversationId) => {
      const roomName = `conversation:${conversationId}`;
      socket.leave(roomName);
     });

    // ==========================================
    // CHAT - SEND MESSAGE
    // ==========================================
    socket.on("chat:message", async (data) => {
      try {
        const {
          conversationId,
          message,
          messageType = "text",
          attachments = [],
        } = data || {};

        if (!conversationId) {
          return socket.emit("chat:error", { message: "Conversation is required" });
        }

        if (messageType === "text" && !message?.trim()) {
          return socket.emit("chat:error", { message: "Message cannot be empty" });
        }

        const conversation = await Conversation.findById(conversationId);

        if (!conversation) {
          return socket.emit("chat:error", { message: "Conversation not found" });
        }

        const isParticipant = await checkIsParticipant(conversation, socket.userId);

        if (!isParticipant) {
          return socket.emit("chat:error", { message: "You are not allowed to send messages" });
        }

        await conversation.populate("participants", "role");
        const participantRoles = (conversation.participants || []).map((p) => p.role);
        if (participantRoles.includes("admin") && participantRoles.includes("patient")) {
          return socket.emit("chat:error", { message: "Direct communication between Admin and Patient is forbidden" });
        }

        if (conversation.status === "closed") {
          return socket.emit("chat:error", { message: "This conversation is closed" });
        }

        const receiverId = await getReceiverId(conversation, socket.userId);

        const newMessage = await Message.create({
          conversation: conversationId,
          sender: socket.userId,
          receiver: receiverId || socket.userId,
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

        // Broadcast to conversation room and recipient user room
        io.to(`conversation:${conversationId}`)
          .to(`user:${receiverId}`)
          .to(`user:${socket.userId}`)
          .emit("chat:message", newMessage);

       } catch (error) {
        console.error("CHAT MESSAGE ERROR:", error);
        socket.emit("chat:error", { message: "Failed to send message" });
      }
    });

    // ==========================================
    // CHAT - TYPING INDICATORS
    // ==========================================
    socket.on("chat:typing", (conversationId) => {
      socket.to(`conversation:${conversationId}`).emit("chat:typing", {
        conversationId,
        userId: socket.userId,
      });
    });

    socket.on("chat:stopTyping", (conversationId) => {
      socket.to(`conversation:${conversationId}`).emit("chat:stopTyping", {
        conversationId,
        userId: socket.userId,
      });
    });

    // ==========================================
    // VIDEO CALL - JOIN ROOM & END CALL
    // ==========================================
    socket.on("call:join", (appointmentId) => {
      if (appointmentId) {
        socket.join(`call:${appointmentId}`);
      }
    });

    socket.on("call:leave", (appointmentId) => {
      if (appointmentId) {
        socket.leave(`call:${appointmentId}`);
      }
    });

    socket.on("call:end", ({ appointmentId, role, name, reason }) => {
      if (appointmentId) {
        const payload = {
          appointmentId,
          endedByRole: role || socket.role,
          endedByName: name || "User",
          reason: reason || "normal",
        };
        io.to(`call:${appointmentId}`).emit("call:ended", payload);
        io.emit(`call:ended:${appointmentId}`, payload);
      }
    });

    // ==========================================
    // VIDEO CALL - RING / INCOMING ALERT
    // STRICTLY DELIVERS ONLY TO THE RECIPIENT'S LATEST SIGNED-IN DEVICE
    // ==========================================
    socket.on("call:ring", async (data) => {
      try {
        const {
          appointmentId,
          recipientUserId,
          recipientDoctorId,
          callerUserId,
          callerName,
          callerRole,
        } = data || {};

        const effectiveCallerId = (callerUserId || socket.userId || "").toString();

        console.log("📞 [call:ring] Received incoming call event:", {
          appointmentId,
          recipientUserId,
          recipientDoctorId,
          callerUserId: effectiveCallerId,
          callerName,
          callerRole,
        });

        // Resolve the authoritative recipient User ID(s)
        const targetUserIds = new Set();

        // 1. Database appointment lookup (most authoritative)
        if (appointmentId) {
          try {
            const apt = await Appointment.findById(appointmentId).populate("doctor");
            if (apt) {
              const patientUserId = (apt.patient?._id || apt.patient)?.toString();
              const doctorUserId = (apt.doctor?.user?._id || apt.doctor?.user)?.toString();

              if (patientUserId && patientUserId !== effectiveCallerId) {
                targetUserIds.add(patientUserId);
              }
              if (doctorUserId && doctorUserId !== effectiveCallerId) {
                targetUserIds.add(doctorUserId);
              }
            }
          } catch (dbErr) {
            console.error("DB lookup error in call:ring:", dbErr.message);
          }
        }

        // 2. Fallback to explicit payload recipient IDs if appointment lookup didn't resolve
        if (targetUserIds.size === 0) {
          if (recipientUserId && recipientUserId.toString() !== effectiveCallerId) {
            targetUserIds.add(recipientUserId.toString());
          } else if (recipientDoctorId) {
            try {
              const docObj = await Doctor.findById(recipientDoctorId).select("user");
              const docUserId = docObj?.user?.toString();
              if (docUserId && docUserId !== effectiveCallerId) {
                targetUserIds.add(docUserId);
              }
            } catch (docErr) {
              console.error("Doctor lookup error in call:ring:", docErr.message);
            }
          }
        }

        // 3. Deliver incoming call ONLY to each recipient's LATEST signed-in session
        for (const uId of targetUserIds) {
          try {
            const recipientUser = await User.findById(uId).select(
              "activeSessionId activeDeviceId role"
            );

            if (recipientUser?.activeSessionId) {
              const latestSessionId = recipientUser.activeSessionId;
              const targetedPayload = {
                ...data,
                targetSessionId: latestSessionId,
              };

              console.log(
                `📞 [call:ring] Routing video call ONLY to latest session session:${latestSessionId} (user:${uId})`
              );
              io.to(`session:${latestSessionId}`).emit("call:incoming", targetedPayload);
            } else {
              // Legacy fallback ONLY if recipient has never created a tracked session yet
              console.log(
                `📞 [call:ring] No activeSessionId for user:${uId}, falling back to user room`
              );
              io.to(`user:${uId}`).emit("call:incoming", data);
            }
          } catch (userErr) {
            console.error("Recipient lookup error in call:ring:", userErr.message);
          }
        }
      } catch (err) {
        console.error("call:ring handler error:", err);
      }
    });

    socket.on("call:decline", ({ appointmentId, declinedByRole, declinedByName }) => {
      if (appointmentId) {
        const payload = {
          appointmentId,
          declinedByRole: declinedByRole || socket.role,
          declinedByName: declinedByName || "User",
        };
        io.to(`call:${appointmentId}`).emit("call:declined", payload);
        io.emit(`call:declined:${appointmentId}`, payload);
      }
    });

    socket.on("disconnect", () => {
       console.log("Socket disconnected:", socket.id, "User:", socket.userId);
    });
  });
};

/**
 * Checks if a user currently has an active connected socket on a DIFFERENT device.
 */
export const hasActiveSocketOnOtherDevice = (userId, currentDeviceId = "") => {
  if (!io || !userId) return false;
  const room = io.sockets.adapter.rooms.get(`user:${userId.toString()}`);
  if (!room || room.size === 0) return false;

  for (const socketId of room) {
    const s = io.sockets.sockets.get(socketId);
    if (!s) continue;
    // If another socket is connected with no deviceId (legacy) or a different deviceId
    if (!currentDeviceId || !s.deviceId || s.deviceId !== currentDeviceId) {
      return true;
    }
  }
  return false;
};

export { io };
export default initializeSocket;