import mongoose from "mongoose";

const adminProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true,
      index: true,
    },

    department: {
      type: String,
      enum: [
        "general",
        "support",
        "medical",
        "finance",
        "operations",
      ],
      default: "general",
    },

    permissions: {
      type: [String],
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const AdminProfile = mongoose.model(
  "AdminProfile",
  adminProfileSchema
);

export default AdminProfile;