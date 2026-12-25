import mongoose from "mongoose";

const medicineItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: function () {
        return this.medicineName || "";
      },
    },
    medicineName: {
      type: String,
      trim: true,
      default: function () {
        return this.name || "";
      },
    },
    dosage: {
      type: String,
      trim: true,
      default: "",
    },
    frequency: {
      type: String,
      trim: true,
      default: "",
    },
    duration: {
      type: String,
      trim: true,
      default: "",
    },
    instructions: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Consultation",
      required: false,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: false,
    },
    diagnosis: {
      type: String,
      required: [true, "Diagnosis is required"],
      trim: true,
    },
    medicines: {
      type: [medicineItemSchema],
      validate: {
        validator: function (val) {
          return Array.isArray(val) && val.length > 0;
        },
        message: "At least one medicine is required",
      },
    },
    instructions: {
      type: String,
      trim: true,
      default: "",
    },
    refillsRemaining: {
      type: Number,
      default: 2,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Virtual field compatibility for frontend medication/medicines
prescriptionSchema.virtual("medications").get(function () {
  return this.medicines;
});

const Prescription = mongoose.model("Prescription", prescriptionSchema);
export default Prescription;