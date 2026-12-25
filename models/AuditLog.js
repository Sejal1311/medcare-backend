import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    action: {
      type: String,
      enum: [
        "create",
        "read",
        "update",
        "delete",

        "login",
        "logout",

        "approve",
        "reject",

        "cancel",
        "confirm",

        "upload",
        "download",

        "payment",
        "refund",

        "verify",
        "block",
        "unblock",
      ],
      required: [true, "Action is required"],
      index: true,
    },

    entity: {
      type: String,
      enum: [
        "User",
        "Doctor",
        "PatientProfile",
        "DoctorProfile",
        "Appointment",
        "Consultation",
        "Prescription",
        "Lab",
        "Report",
        "Payment",
        "Review",
        "MedicalRecord",
        "Notification",
      ],
      required: [true, "Entity is required"],
      index: true,
    },

    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },

    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: [
        1000,
        "Description cannot exceed 1000 characters",
      ],
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    ipAddress: {
      type: String,
      default: null,
      trim: true,
    },

    userAgent: {
      type: String,
      default: null,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Useful for finding a user's activity
auditLogSchema.index({
  user: 1,
  createdAt: -1,
});

// Useful for entity history
auditLogSchema.index({
  entity: 1,
  entityId: 1,
  createdAt: -1,
});

const AuditLog = mongoose.model(
  "AuditLog",
  auditLogSchema
);

export default AuditLog;