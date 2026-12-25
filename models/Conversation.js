import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
      index: true,
    },

    conversationType: {
      type: String,
      enum: ["patient-doctor", "doctor-admin", "doctor-doctor", "general"],
      default: "patient-doctor",
      index: true,
    },

    lastMessage: {
      type: String,
      default: "",
      trim: true,
      maxlength: [5000, "Last message cannot exceed 5000 characters"],
    },

    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    status: {
      type: String,
      enum: ["active", "archived", "closed"],
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

conversationSchema.index({
  participants: 1,
  lastMessageAt: -1,
});

const Conversation = mongoose.model("Conversation", conversationSchema);

export default Conversation;
