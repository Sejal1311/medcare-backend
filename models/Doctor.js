import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema(
  {
    // ==========================================
    // USER REFERENCE
    // ==========================================

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      unique: true,
    },

    // ==========================================
    // PROFESSIONAL INFORMATION
    // ==========================================

    // specialty: {
    //   type: mongoose.Schema.Types.ObjectId,
    //   ref: "Specialization",
    //   required: [true, "Speciality is required"],
    // },
    specialty: {
  type: String,
  required: [true, "Specialty is required"],
  trim: true,
},

    qualification: {
      type: String,
       trim: true,
    },

    experience: {
      type: Number,
       min: [0, "Experience cannot be negative"],
    },

    licenseNumber: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },

    // ==========================================
    // ABOUT DOCTOR
    // ==========================================

    about: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        2000,
        "About cannot exceed 2000 characters",
      ],
    },

    // ==========================================
    // CONSULTATION
    // ==========================================

    fees: {
      type: Number,
       min: [0, "Fees cannot be negative"],
    },

    consultationType: {
      type: [String],
      enum: ["video", "in-person"],
      default: ["in-person"],
    },

    // ==========================================
    // LANGUAGES
    // ==========================================

    languages: {
      type: [String],
      default: [],
    },

    // ==========================================
    // CLINIC / WORK INFORMATION
    // ==========================================

    clinicName: {
      type: String,
      trim: true,
      default: "",
    },

    clinicAddress: {
      type: String,
      trim: true,
      default: "",
    },

    // ==========================================
    // AVAILABILITY
    // ==========================================

    isAvailable: {
      type: Boolean,
      default: true,
    },

    // ==========================================
    // VERIFICATION
    // ==========================================

    

    verifiedAt: {
      type: Date,
      default: null,
    },

    // ==========================================
    // RATING
    // ==========================================

    rating: {
      type: Number,
      default: 0,
      min: [0, "Rating cannot be less than 0"],
      max: [5, "Rating cannot be greater than 5"],
    },

    totalReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    registrationNumber: {
  type: String,
  trim: true,
  unique: true,
  sparse: true,
},

licenseAuthority: {
  type: String,
  trim: true,
  default: "",
},

licenseExpiryDate: {
  type: Date,
  default: null,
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

const Doctor = mongoose.model("Doctor", doctorSchema);

export default Doctor;