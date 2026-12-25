import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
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
      default: null,
      index: true,
    },

    lab: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lab",
      required: [true, "Lab is required"],
      index: true,
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },

    testName: {
      type: String,
      required: [true, "Test name is required"],
      trim: true,
    },

    testType: {
      type: String,
      enum: [
        "blood",
        "urine",
        "imaging",
        "pathology",
        "cardiology",
        "other",
      ],
      required: [true, "Test type is required"],
    },

    testDate: {
      type: Date,
      required: [true, "Test date is required"],
      index: true,
    },

    result: {
      type: String,
      required: [true, "Test result is required"],
      trim: true,
    },

    findings: {
      type: String,
      default: "",
      trim: true,
    },

    remarks: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        2000,
        "Remarks cannot exceed 2000 characters",
      ],
    },

    reportFile: {
      type: String,
      default: "",
      trim: true,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "completed",
        "cancelled",
      ],
      default: "pending",
      index: true,
    },

    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

reportSchema.index({
  patient: 1,
  testDate: -1,
});

reportSchema.index({
  lab: 1,
  testDate: -1,
});

reportSchema.index({
  patient: 1,
  status: 1,
});

const Report = mongoose.model("Report", reportSchema);

export default Report;