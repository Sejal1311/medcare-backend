import Report from "../models/Report.js";
import Appointment from "../models/Appointment.js";
import createNotification from "../utils/createNotification.js";


// CREATE REPORT
export const createReport = async (req, res) => {
  try {
    const {
      appointment,
      title,
      description,
      reportType,
    } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Report file is required",
      });
    }

    const appointmentData =
      await Appointment.findById(appointment);

    if (!appointmentData) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // Only doctor of this appointment can upload report
    if (
      appointmentData.doctor.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only upload report for your appointment",
      });
    }

    const report = await Report.create({
      appointment,
      patient: appointmentData.patient,
      doctor: appointmentData.doctor,
      title,
      description,
      reportType,
      fileUrl: `/uploads/reports/${req.file.filename}`,
      fileName: req.file.originalname,
    });

    await createNotification({
      user: appointmentData.patient,
      type: "report",
      title: "New Medical Report",
      message: "A new medical report has been uploaded for you.",
    })

    res.status(201).json({
      success: true,
      message: "Report uploaded successfully",
      report,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET MY REPORTS - PATIENT
export const getMyReports = async (req, res) => {
  try {
    const reports = await Report.find({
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
      count: reports.length,
      reports,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET DOCTOR REPORTS
export const getDoctorReports = async (req, res) => {
  try {
    const reports = await Report.find({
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
      count: reports.length,
      reports,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET SINGLE REPORT
export const getReportById = async (req, res) => {
  try {
    const report = await Report.findById(req.params.id)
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

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    // Patient, doctor or admin can view
    if (
      req.user.role !== "admin" &&
      report.patient._id.toString() !==
        req.user._id.toString() &&
      report.doctor._id.toString() !==
        req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE REPORT
export const updateReport = async (req, res) => {
  try {
    const report =
      await Report.findById(req.params.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    if (
      report.doctor.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Only doctor can update report",
      });
    }

    const {
      title,
      description,
      reportType,
    } = req.body;

    if (title !== undefined) {
      report.title = title;
    }

    if (description !== undefined) {
      report.description = description;
    }

    if (reportType !== undefined) {
      report.reportType = reportType;
    }

    // Replace file if new file uploaded
    if (req.file) {
      report.fileUrl =
        `/uploads/reports/${req.file.filename}`;

      report.fileName =
        req.file.originalname;
    }

    await report.save();

    res.status(200).json({
      success: true,
      message: "Report updated successfully",
      report,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// DELETE REPORT
export const deleteReport = async (req, res) => {
  try {
    const report =
      await Report.findById(req.params.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    if (
      req.user.role !== "admin" &&
      report.doctor.toString() !==
        req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    await report.deleteOne();

    res.status(200).json({
      success: true,
      message: "Report deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};