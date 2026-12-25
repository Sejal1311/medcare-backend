import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Patient is required"],
      index: true,
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: [true, "Appointment is required"],
      index: true,
    },
    doctor: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true,
},

    amount: {
      type: Number,
      required: [true, "Payment amount is required"],
      min: [0, "Amount cannot be negative"],
    },

    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      trim: true,
    },

    paymentMethod: {
      type: String,
      enum: [
        "card",
        "upi",
        "netbanking",
        "wallet",
        "cash",
      ],
      required: [true, "Payment method is required"],
    },

    gateway: {
      type: String,
      enum: [
        "razorpay",
        "stripe",
        "cash",
        "other",
      ],
      required: [true, "Payment gateway is required"],
    },

    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "paid",
        "failed",
        "cancelled",
        "refunded",
        "partially_refunded",
      ],
      default: "pending",
      index: true,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    refund: {
      amount: {
        type: Number,
        default: 0,
        min: 0,
      },

      reason: {
        type: String,
        default: "",
        trim: true,
      },

      transactionId: {
        type: String,
        default: "",
        trim: true,
      },

      refundedAt: {
        type: Date,
        default: null,
      },
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Patient payment history
paymentSchema.index({
  patient: 1,
  createdAt: -1,
});

// Appointment payment lookup
paymentSchema.index({
  appointment: 1,
  status: 1,
  unique:true
});

// Gateway transaction lookup
paymentSchema.index({
  transactionId: 1,
});

const Payment = mongoose.model(
  "Payment",
  paymentSchema
);

export default Payment;