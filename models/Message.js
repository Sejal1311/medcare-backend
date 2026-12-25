import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: [true, "Conversation is required"],
      index: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Sender is required"],
      index: true,
    },

    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Receiver is required"],
      index: true,
    },

    message: {
      type: String,
      trim: true,
      maxlength: [
        5000,
        "Message cannot exceed 5000 characters",
      ],
      default: "",
    },

    messageType: {
      type: String,
      enum: [
        "text",
        "image",
        "file",
        "system",
      ],
      default: "text",
      index: true,
    },

    attachments: [
      {
        url: {
          type: String, 
          required: true,
          trim: true,
        },

        fileName: {
          type: String,
          required: true,
          trim: true,
          maxlength: 255,
        },

        mimeType: {
          type: String,
          required: true,
          trim: true,
        },

        size: {
          type: Number,
          required: true,
          min: 1,
        },
      },
    ],

    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Conversation messages ordered by newest
messageSchema.index({
  conversation: 1,
  createdAt: -1,
});

// Unread messages
messageSchema.index({
  receiver: 1,
  isRead: 1,
  createdAt: -1,
});

const Message = mongoose.model(
  "Message",
  messageSchema
);

export default Message;