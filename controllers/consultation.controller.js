import Consultation from "../models/Consultation.js";
import Appointment from "../models/Appointment.js";


// CREATE CONSULTATION
export const createConsultation = async (req, res) => {
  try {
    const {
      appointment,
      symptoms,
      diagnosis,
      notes,
    } = req.body;

    const existingAppointment =
      await Appointment.findById(appointment);

    if (!existingAppointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    if (
      existingAppointment.doctor.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only create consultation for your appointment",
      });
    }

    if (
      existingAppointment.status !== "confirmed"
    ) {
      return res.status(400).json({
        success: false,
        message: "Appointment must be confirmed",
      });
    }

    const existingConsultation =
      await Consultation.findOne({ appointment });

    if (existingConsultation) {
      return res.status(400).json({
        success: false,
        message: "Consultation already exists",
      });
    }

    const consultation =
      await Consultation.create({
        appointment,
        patient: existingAppointment.patient,
        doctor: existingAppointment.doctor,
        symptoms,
        diagnosis,
        notes,
        status: "ongoing",
      });

    res.status(201).json({
      success: true,
      message: "Consultation created successfully",
      consultation,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET MY CONSULTATIONS - PATIENT
export const getMyConsultations = async (req, res) => {
  try {
    const consultations =
      await Consultation.find({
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
      count: consultations.length,
      consultations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET DOCTOR CONSULTATIONS
export const getDoctorConsultations = async (
  req,
  res
) => {
  try {
    const consultations =
      await Consultation.find({
        doctor: req.user._id,
      })
        .populate(
          "patient",
          "fullName email phone avatar"
        )
        .populate(
          "appointment",
          "appointmentDate startTime endTime"
        )
        .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: consultations.length,
      consultations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET SINGLE CONSULTATION
export const getConsultationById = async (
  req,
  res
) => {
  try {
    const consultation =
      await Consultation.findById(req.params.id)
        .populate(
          "patient",
          "fullName email phone avatar"
        )
        .populate(
          "doctor",
          "fullName specialty avatar"
        )
        .populate(
          "appointment",
          "appointmentDate startTime endTime"
        );

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: "Consultation not found",
      });
    }

    if (
      req.user.role !== "admin" &&
      consultation.patient._id.toString() !==
        req.user._id.toString() &&
      consultation.doctor._id.toString() !==
        req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    res.status(200).json({
      success: true,
      consultation,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE CONSULTATION
export const updateConsultation = async (
  req,
  res
) => {
  try {
    const consultation =
      await Consultation.findById(req.params.id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: "Consultation not found",
      });
    }

    if (
      consultation.doctor.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Only doctor can update consultation",
      });
    }

    const {
      symptoms,
      diagnosis,
      notes,
    } = req.body;

    if (symptoms !== undefined) {
      consultation.symptoms = symptoms;
    }

    if (diagnosis !== undefined) {
      consultation.diagnosis = diagnosis;
    }

    if (notes !== undefined) {
      consultation.notes = notes;
    }

    await consultation.save();

    res.status(200).json({
      success: true,
      message: "Consultation updated successfully",
      consultation,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// COMPLETE CONSULTATION
export const completeConsultation = async (
  req,
  res
) => {
  try {
    const consultation =
      await Consultation.findById(req.params.id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: "Consultation not found",
      });
    }

    if (
      consultation.doctor.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Only doctor can complete consultation",
      });
    }

    consultation.status = "completed";

    await consultation.save();

    await Appointment.findByIdAndUpdate(
      consultation.appointment,
      {
        status: "completed",
      }
    );

    res.status(200).json({
      success: true,
      message: "Consultation completed successfully",
      consultation,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};