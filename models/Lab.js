import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Medicine name is required"],
      trim: true,
    },

    dosage: {
      type: String,
      required: [true, "Medicine dosage is required"],
      trim: true,
    },

    frequency: {
      type: String,
      required: [true, "Medicine frequency is required"],
      trim: true,
    },

    duration: {
      type: String,
      required: [true, "Medicine duration is required"],
      trim: true,
    },

    route: {
      type: String,
      enum: [
        "oral",
        "topical",
        "injection",
        "inhalation",
        "sublingual",
        "rectal",
        "other",
      ],
      default: "oral",
    },

    instructions: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        500,
        "Instructions cannot exceed 500 characters",
      ],
    },
  },
  {
    _id: false,
  }
);

const prescriptionSchema = new mongoose.Schema(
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

    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Consultation",
      required: [true, "Consultation is required"],
    },

    diagnosis: {
      type: String,
      required: [true, "Diagnosis is required"],
      trim: true,
      maxlength: [
        2000,
        "Diagnosis cannot exceed 2000 characters",
      ],
    },

    medicines: {
      type: [medicineSchema],
      required: true,
      validate: {
        validator: function (medicines) {
          return medicines.length > 0;
        },
        message: "At least one medicine is required",
      },
    },

    advice: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        2000,
        "Advice cannot exceed 2000 characters",
      ],
    },

    followUpDate: {
      type: Date,
      default: null,
    },

    status: {
      type: String,
      enum: [
        "active",
        "completed",
        "cancelled",
      ],
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

prescriptionSchema.index({
  patient: 1,
  createdAt: -1,
});

prescriptionSchema.index({
  doctor: 1,
  createdAt: -1,
});

const Prescription = mongoose.model(
  "Prescription",
  prescriptionSchema
);

export default Prescription;