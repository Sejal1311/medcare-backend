import mongoose from "mongoose";

const patientProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true,
      index: true,
    },

    dateOfBirth: {
      type: Date,
      default: null,
    },

    gender: {
      type: String,
      enum: [
        "Male",
        "Female",
        "Other",
        "prefer_not_to_say",
      ],
      default: "prefer_not_to_say",
    },

    avatar: {
      type: String,
      default: "",
    },

    bloodGroup: {
      type: String,
      enum: [
        "A+",
        "A-",
        "B+",
        "B-",
        "AB+",
        "AB-",
        "O+",
        "O-",
        "unknown",
      ],
      default: "unknown",
    },

    height: {
      value: {
        type: Number,
        min: 0,
      },

      unit: {
        type: String,
        enum: ["cm", "ft"],
        default: "cm",
      },
    },

    weight: {
      value: {
        type: Number,
        min: 0,
      },

      unit: {
        type: String,
        enum: ["kg", "lb"],
        default: "kg",
      },
    },

    allergies: {
      type: [String],
      default: [],
    },

    chronicConditions: {
      type: [String],
      default: [],
    },

    emergencyContact: {
      name: {
        type: String,
        trim: true,
        default: "",
      },

      relationship: {
        type: String,
        trim: true,
        default: "",
      },

      phone: {
        type: String,
        trim: true,
        default: "",
      },
    },

    insurance: {
      provider: {
        type: String,
        trim: true,
        default: "",
      },

      policyNumber: {
        type: String,
        trim: true,
        default: "",
      },

      expiryDate: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  }
);

const PatientProfile = mongoose.model(
  "PatientProfile",
  patientProfileSchema
);

export default PatientProfile;