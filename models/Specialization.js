import mongoose from "mongoose";

const specializationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Specialization name is required"],
      unique: true,
      trim: true,
    },

    slug: {
      type: String,
      required: [true, "Specialization slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    icon: {
      type: String,
      default: "",
      trim: true,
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
  },
  {
    timestamps: true,
  }
);

const Specialization = mongoose.model(
  "Specialization",
  specializationSchema
);

export default Specialization;