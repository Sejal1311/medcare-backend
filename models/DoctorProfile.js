import mongoose from "mongoose";

const doctorProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true,
      index: true,
    },

    specialization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Specialization",
      required: [true, "Specialization is required"],
      index: true,
    },

    qualifications: {
      type: [String],
      default: [],
    },

    experience: {
      type: Number,
      min: [0, "Experience cannot be negative"],
      default: 0,
    },

    licenseNumber: {
      type: String,
      required: [true, "Medical license number is required"],
      trim: true,
      unique: true,
      sparse: true,
    },

    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        2000,
        "Bio cannot exceed 2000 characters",
      ],
    },

    consultationFee: {
      amount: {
        type: Number,
        required: [true, "Consultation fee is required"],
        min: [0, "Fee cannot be negative"],
      },

      currency: {
        type: String,
        default: "INR",
        uppercase: true,
        trim: true,
      },
    },

    languages: {
      type: [String],
      default: [],
    },

    clinic: {
      name: {
        type: String,
        default: "",
        trim: true,
      },

      address: {
        type: String,
        default: "",
        trim: true,
      },

      city: {
        type: String,
        default: "",
        trim: true,
      },

      state: {
        type: String,
        default: "",
        trim: true,
      },

      pincode: {
        type: String,
        default: "",
        trim: true,
      },

      location: {
        type: {
          type: String,
          enum: ["Point"],
          default: "Point",
        },

        coordinates: {
          type: [Number],
          default: [0, 0],
        },
      },
    },

    verificationStatus: {
      type: String,
      enum: [
        "pending",
        "verified",
        "rejected",
      ],
      default: "pending",
      index: true,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Nearby doctor search
doctorProfileSchema.index({
  "clinic.location": "2dsphere",
});

// Doctor filtering
doctorProfileSchema.index({
  specialization: 1,
  verificationStatus: 1,
  isAvailable: 1,
});

const DoctorProfile = mongoose.model(
  "DoctorProfile",
  doctorProfileSchema
);

export default DoctorProfile;