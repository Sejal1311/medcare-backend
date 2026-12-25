import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Patient is required"],
      index: true,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Uploader is required"],
      index: true,
    },

    type: {
      type: String,
      enum: [
        "prescription",
        "lab_report",
        "medical_report",
        "medical_image",
        "medical_certificate",
        "insurance",
        "discharge_summary",
        "other",
      ],
      required: [true, "Document type is required"],
      index: true,
    },

    name: {
      type: String,
      required: [true, "Document name is required"],
      trim: true,
      maxlength: [
        255,
        "Document name cannot exceed 255 characters",
      ],
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        500,
        "Description cannot exceed 500 characters",
      ],
    },

    fileUrl: {
      type: String,
      required: [true, "File URL is required"],
      trim: true,
    },

    fileKey: {
      type: String,
      default: null,
      trim: true,
    },

    mimeType: {
      type: String,
      required: [true, "MIME type is required"],
      trim: true,
    },

    size: {
      type: Number,
      required: [true, "File size is required"],
      min: [1, "File size must be greater than 0"],
    },

    relatedAppointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },

    relatedPrescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Prescription",
      default: null,
    },

    relatedReport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Report",
      default: null,
    },

    relatedMedicalRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MedicalRecord",
      default: null,
    },

    visibility: {
      type: String,
      enum: [
        "private",
        "patient_and_doctor",
        "care_team",
      ],
      default: "patient_and_doctor",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Patient's documents
documentSchema.index({
  patient: 1,
  createdAt: -1,
});

// Filter documents by type
documentSchema.index({
  patient: 1,
  type: 1,
});

const Document = mongoose.model(
  "Document",
  documentSchema
);

export default Document;