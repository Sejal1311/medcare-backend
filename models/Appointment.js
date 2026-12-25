import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Patient is required"],
      index: true,
    },

    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: [true, "Doctor is required"],
      index: true,
    },

    availability: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DoctorAvailability",
      required: [true, "Availability is required"],
    },

    appointmentDate: {
      type: Date,
      required: [true, "Appointment date is required"],
      index: true,
    },

    startTime: {
      type: String,
      required: [true, "Start time is required"],
      trim: true,
    },

    endTime: {
      type: String,
      required: [true, "End time is required"],
      trim: true,
    },

    appointmentType: {
      type: String,
      enum: ["video", "in-person"],
      required: [true, "Appointment type is required"],
    },

    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "completed",
        "cancelled",
        "rejected",
        "no-show",
      ],
      default: "pending",
      index: true,
    },

    reason: {
      type: String,
      required: [true, "Appointment reason is required"],
      trim: true,
      maxlength: [
        500,
        "Reason cannot exceed 500 characters",
      ],
    },

    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        1000,
        "Notes cannot exceed 1000 characters",
      ],
    },

    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null,
    },

    paymentStatus: {
      type: String,
      enum: [
        "pending",
        "paid",
        "failed",
        "refunded",
      ],
      default: "pending",
    },

    videoCallTrial: {
      hasUsedFreeTrial: {
        type: Boolean,
        default: false,
      },
      callStartedAt: {
        type: Date,
        default: null,
      },
      callEndedAt: {
        type: Date,
        default: null,
      },
      callDurationSeconds: {
        type: Number,
        default: 0,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Useful for doctor appointment queries
appointmentSchema.index({
  doctor: 1,
  appointmentDate: 1,
});

// Useful for patient appointment queries
appointmentSchema.index({
  patient: 1,
  appointmentDate: 1,
});

// Useful for checking appointments by doctor/date/status
appointmentSchema.index({
  doctor: 1,
  appointmentDate: 1,
  status: 1,
});

const Appointment = mongoose.model(
  "Appointment",
  appointmentSchema
);

export default Appointment;