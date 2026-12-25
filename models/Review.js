import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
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
      required: [true, "Doctor is required"],
      index: true,
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: [true, "Appointment is required"],
    },

    rating: {
      type: Number,
      required: [true, "Rating is required"],
      min: [1, "Rating must be at least 1"],
      max: [5, "Rating cannot exceed 5"],
    },

    comment: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        1000,
        "Comment cannot exceed 1000 characters",
      ],
    },

    status: {
      type: String,
      enum: [
        "published",
        "pending",
        "hidden",
        "rejected",
      ],
      default: "published",
      index: true,
    },

    doctorReply: {
      comment: {
        type: String,
        default: "",
        trim: true,
        maxlength: [
          1000,
          "Reply cannot exceed 1000 characters",
        ],
      },

      repliedAt: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  }
);

// One patient can review an appointment only once
reviewSchema.index(
  {
    patient: 1,
    appointment: 1,
  },
  {
    unique: true,
  }
);

// Useful for doctor's reviews
reviewSchema.index({
  doctor: 1,
  status: 1,
  createdAt: -1,
});

const Review = mongoose.model("Review", reviewSchema);

export default Review;