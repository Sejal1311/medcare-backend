import mongoose from "mongoose"
 
const userSchema = new mongoose.Schema({
fullName : { type: String, required:[true, "Full name is required"] ,
     trim: true, 
    },

email: { type: String,
     required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
     },

password: { type: String, 
    required: [true, "Password is required"],
    minlength: 6,
    select: false,
},

phone: { type: String,
     required: [true, "Phone Number is required"], 
     unique: true,
     trim: true,
    },

role: {
    type: String,
    enum: ["patient", "doctor", "admin"],
    default: "patient",
},


    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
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
      ],
    },

    address: {
      type: String,

    },

    height: {
      type: Number,
    },

    weight: {
      type: Number,
    },

    allergies: {
      type: [String],
      default: [],
    },

    emergencyContact: {
      name: {
        type: String,
        default: "",
      },
      relationship: {
        type: String,
        default: "",
      },
      phone: {
        type: String,
        default: "",
      },
    },

    insurance: {
      provider: {
        type: String,
        default: "",
      },
      policyNumber: {
        type: String,
        default: "",
      },
      groupNumber: {
        type: String,
        default: "",
      },
    },

specialty: {
    type: String,
    default: "",
},

 dateOfBirth: {
      type: Date,
    },

avatar: {
    type: String,
    default: "",
},

isBlocked: {
    type: Boolean,
    default: false,
},

isActive: {
    type: Boolean,
    default: true,
},

emailVerified: {
  type: Boolean,
  default: false,
},

emailVerificationToken: {
  type: String,
  default: null,
  select: false,
},

emailVerificationExpires: {
  type: Date,
  default: null,
  select: false,
},

passwordResetToken: {
  type: String,
  default: null,
  select: false,
},

passwordResetExpires: {
  type: Date,
  default: null,
},

passwordResetOtp: {
  type: String,
  default: null,
  select: false,
},

passwordResetOtpExpires: {
  type: Date,
  default: null,
  select: false,
},

passwordResetOtpAttempts: {
  type: Number,
  default: 0,
  select: false,
},

passwordResetLastSentAt: {
  type: Date,
  default: null,
  select: false,
},

passwordResetSessionToken: {
  type: String,
  default: null,
  select: false,
},

passwordResetSessionExpires: {
  type: Date,
  default: null,
  select: false,
},

isApproved: {
  type: Boolean,
  default: false,
},

subscription: {
  plan: {
    type: String,
    enum: ["free", "monthly", "annual", "pro", "premium"],
    default: "free",
  },
  status: {
    type: String,
    enum: ["inactive", "active", "expired"],
    default: "inactive",
  },
  startDate: {
    type: Date,
    default: null,
  },
  endDate: {
    type: Date,
    default: null,
  },
  amountPaid: {
    type: Number,
    default: 0,
  },
},

videoConsultationTrial: {
  hasUsedFreeTrial: {
    type: Boolean,
    default: false,
  },
  trialUsedAt: {
    type: Date,
    default: null,
  },
  trialAppointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Appointment",
    default: null,
  },
},

// Active device session tracking (latest signed-in device receives video calls)
activeSessionId: {
  type: String,
  default: null,
},

activeDeviceId: {
  type: String,
  default: null,
},

activeDeviceInfo: {
  type: String,
  default: "",
},

lastLoginAt: {
  type: Date,
  default: null,
},

// New-device login OTP security verification
loginOtp: {
  type: String,
  default: null,
  select: false,
},

loginOtpExpires: {
  type: Date,
  default: null,
  select: false,
},

loginOtpAttempts: {
  type: Number,
  default: 0,
  select: false,
},

loginOtpDeviceId: {
  type: String,
  default: null,
  select: false,
},

loginOtpLastSentAt: {
  type: Date,
  default: null,
  select: false,
},
},
{
    timestamps: true,

}
);

// Required specialty only for docors
// userSchema.pre("validate", function (next){
//     if ( this.role === "doctor" && !this.specialty) {
//         this.invalidate("specialty", "Specialty is required for doctors");
//     }
//     next();
// });

const User = mongoose.model("User", userSchema);
export default User;