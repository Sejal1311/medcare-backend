import Payment from "../models/Payment.js";
import Appointment from "../models/Appointment.js";


// CREATE PAYMENT
export const createPayment = async (req, res) => {
  try {
    const {
      appointment,
      amount,
      paymentMethod,
    } = req.body;

    const appointmentData =
      await Appointment.findById(appointment);

    if (!appointmentData) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    if (
      appointmentData.patient.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only pay for your own appointment",
      });
    }

    const existingPayment = await Payment.findOne({
      appointment,
    });

    if (existingPayment) {
      return res.status(400).json({
        success: false,
        message: "Payment already exists for this appointment",
      });
    }

    const payment = await Payment.create({
      appointment,
      patient: appointmentData.patient,
      doctor: appointmentData.doctor,
      amount,
      paymentMethod,
      status: "pending",
    });

    res.status(201).json({
      success: true,
      message: "Payment created successfully",
      payment,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET MY PAYMENTS
export const getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.find({
      patient: req.user._id,
    })
      .populate(
        "doctor",
        "fullName specialty avatar"
      )
      .populate(
        "appointment",
        "appointmentDate startTime endTime"
      )
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: payments.length,
      payments,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET SINGLE PAYMENT
export const getPaymentById = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate(
        "patient",
        "fullName email"
      )
      .populate(
        "doctor",
        "fullName specialty"
      )
      .populate(
        "appointment",
        "appointmentDate startTime endTime"
      );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    if (
      req.user.role !== "admin" &&
      payment.patient._id.toString() !==
        req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    res.status(200).json({
      success: true,
      payment,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE PAYMENT STATUS
export const updatePaymentStatus = async (req, res) => {
  try {
    const { status, transactionId } = req.body;

    const allowedStatuses = [
      "pending",
      "paid",
      "failed",
      "refunded",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status",
      });
    }

    const payment =
      await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    payment.status = status;

    if (transactionId !== undefined) {
      payment.transactionId = transactionId;
    }

    await payment.save();

    res.status(200).json({
      success: true,
      message: "Payment status updated successfully",
      payment,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};