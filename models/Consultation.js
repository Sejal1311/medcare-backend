import mongoose from "mongoose";

const consultationSchema = new mongoose.Schema(
  {
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: [true, "Appointment is required"],
      unique: true,
    },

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

    type: {
      type: String,
      enum: ["video", "in-person"],
      required: [true, "Consultation type is required"],
    },

    symptom: {
          type: String,
          
    },

    status: {
      type: String,
      enum: [
        "scheduled",
        "ongoing",
        "completed",
        "cancelled",
      ],
      default: "scheduled",
      index: true,
    },

    meetingLink: {
      type: String,
      default: "",
      trim: true,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    endedAt: {
      type: Date,
      default: null,
    },

    duration: {
      type: Number,
      default: 0,
      min: [0, "Duration cannot be negative"],
    },

    doctorNotes: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        3000,
        "Doctor notes cannot exceed 3000 characters",
      ],
    },

    diagnosis: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        2000,
        "Diagnosis cannot exceed 2000 characters",
      ],
    },
  },
  {
    timestamps: true,
  }
);

consultationSchema.index({
  doctor: 1,
  status: 1,
});

consultationSchema.index({
  patient: 1,
  createdAt: -1,
});

const Consultation = mongoose.model(
  "Consultation",
  consultationSchema
);

export default Consultation;