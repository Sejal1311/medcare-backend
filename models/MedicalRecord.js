import mongoose from "mongoose";

const medicalHistorySchema = new mongoose.Schema(
  {
    condition: {
      type: String,
      required: [true, "Medical condition is required"],
      trim: true,
    },

    diagnosedAt: {
      type: Date,
      default: null,
    },

    notes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const medicalRecordSchema = new mongoose.Schema(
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
      default: null,
      index: true,
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },

    recordType: {
      type: String,
      enum: [
        "consultation",
        "diagnosis",
        "medical_history",
        "surgery",
        "hospitalization",
        "other",
      ],
      required: [true, "Record type is required"],
      index: true,
    },

    title: {
      type: String,
      required: [true, "Record title is required"],
      trim: true,
      maxlength: [
        200,
        "Title cannot exceed 200 characters",
      ],
    },

    diagnosis: {
      type: [String],
      default: [],
    },

    symptoms: {
      type: [String],
      default: [],
    },

    allergies: {
      type: [String],
      default: [],
    },

    medicalHistory: {
      type: [medicalHistorySchema],
      default: [],
    },

    treatment: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        3000,
        "Treatment cannot exceed 3000 characters",
      ],
    },

    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        5000,
        "Notes cannot exceed 5000 characters",
      ],
    },

    recordDate: {
      type: Date,
      required: [true, "Record date is required"],
      index: true,
    },

    visibility: {
      type: String,
      enum: [
        "private",
        "care_team",
      ],
      default: "care_team",
    },
  },
  {
    timestamps: true,
  }
);

// Patient's medical history timeline
medicalRecordSchema.index({
  patient: 1,
  recordDate: -1,
});

// Doctor's records
medicalRecordSchema.index({
  doctor: 1,
  recordDate: -1,
});

const MedicalRecord = mongoose.model(
  "MedicalRecord",
  medicalRecordSchema
);

export default MedicalRecord;