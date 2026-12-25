import User from "../models/User.js";
import Appointment from "../models/Appointment.js";
import Prescription from "../models/Prescription.js";
import Report from "../models/Report.js";
import Payment from "../models/Payment.js";
import AuditLog from "../models/AuditLog.js";
import Doctor from "../models/Doctor.js";
import Conversation from "../models/Conversation.js";


// DASHBOARD
export const getDashboard = async (req, res) => {
  try {
    const [
      totalUsers,
      totalDoctors,
      totalPatients,
      totalAppointments,
      totalPrescriptions,
      totalReports,
      totalPayments,
      pendingDoctors,
      completedAppointments,
      cancelledAppointments,
      noShowAppointments,
    ] = await Promise.all([
      User.countDocuments(),

      User.countDocuments({
        role: "doctor",
      }),

      User.countDocuments({
        role: "patient",
      }),

      Appointment.countDocuments(),

      Prescription.countDocuments(),

      Report.countDocuments(),

      Payment.countDocuments({
        status: "paid",
      }),

      User.countDocuments({
        role: "doctor",
        isApproved: false,
      }),

      Appointment.countDocuments({
        status: "completed",
      }),

      Appointment.countDocuments({
        status: "cancelled",
      }),

      Appointment.countDocuments({
        status: "no-show",
      }),
    ]);

    res.status(200).json({
      success: true,
      dashboard: {
        totalUsers,
        totalDoctors,
        totalPatients,
        totalAppointments,
        totalPrescriptions,
        totalReports,
        totalPayments,
        pendingDoctors,
        completedAppointments,
        cancelledAppointments,
        noShowAppointments,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET ALL USERS
export const getAllUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("-password -refreshToken")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET ALL DOCTORS
export const getAllDoctors = async (req, res) => {
  try {
    const doctors = await User.find({
      role: "doctor",
    })
      .select("-password -refreshToken")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: doctors.length,
      doctors,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET ALL PATIENTS
export const getAllPatients = async (req, res) => {
  try {
    const patients = await User.find({
      role: "patient",
    })
      .select("-password -refreshToken")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: patients.length,
      patients,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// BLOCK / UNBLOCK USER
export const toggleUserBlock = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Admin cannot block himself
    if (
      user._id.toString() ===
      req.user._id.toString()
    ) {
      return res.status(400).json({
        success: false,
        message: "You cannot block yourself",
      });
    }

    user.isBlocked = !user.isBlocked;

    await user.save();

    // Audit log
    await AuditLog.create({
      user: req.user._id,
      action: user.isBlocked ? "block" : "unblock",
      entity: "User",
      entityId: user._id,
      description: `Admin ${req.user.fullName} ${user.isBlocked ? "blocked" : "unblocked"} user ${user.fullName}`,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    res.status(200).json({
      success: true,
      message: user.isBlocked
        ? "User blocked successfully"
        : "User unblocked successfully",
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// APPROVE DOCTOR
export const approveDoctor = async (req, res) => {
  try {
    const doctor = await User.findOne({
      _id: req.params.id,
      role: "doctor",
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    doctor.isApproved = true;

    await doctor.save();

    // Audit log
    await AuditLog.create({
      user: req.user._id,
      action: "approve",
      entity: "Doctor",
      entityId: doctor._id,
      description: `Admin ${req.user.fullName} approved doctor ${doctor.fullName}`,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    res.status(200).json({
      success: true,
      message: "Doctor approved successfully",
      doctor,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// REJECT DOCTOR
export const rejectDoctor = async (req, res) => {
  try {
    const { reason } = req.body;

    const doctor = await User.findOne({
      _id: req.params.id,
      role: "doctor",
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    doctor.isApproved = false;

    await doctor.save();

    // Audit log
    await AuditLog.create({
      user: req.user._id,
      action: "reject",
      entity: "Doctor",
      entityId: doctor._id,
      description: `Admin ${req.user.fullName} rejected doctor ${doctor.fullName}. Reason: ${reason || "No reason provided"}`,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    res.status(200).json({
      success: true,
      message: "Doctor rejected successfully",
      doctor,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE DOCTOR STATUS (suspend, activate, etc.)
export const updateDoctorStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const doctor = await User.findOne({
      _id: req.params.id,
      role: "doctor",
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    if (status === "suspended") {
      doctor.isBlocked = true;
    } else if (status === "active") {
      doctor.isBlocked = false;
      doctor.isApproved = true;
    }

    await doctor.save();

    // Audit log
    await AuditLog.create({
      user: req.user._id,
      action: "update",
      entity: "Doctor",
      entityId: doctor._id,
      description: `Admin ${req.user.fullName} changed doctor ${doctor.fullName} status to ${status}`,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    res.status(200).json({
      success: true,
      message: `Doctor status updated to ${status}`,
      doctor,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// DELETE USER
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (
      user._id.toString() ===
      req.user._id.toString()
    ) {
      return res.status(400).json({
        success: false,
        message: "Admin cannot delete himself",
      });
    }

    // Audit log before deletion
    await AuditLog.create({
      user: req.user._id,
      action: "delete",
      entity: "User",
      entityId: user._id,
      description: `Admin ${req.user.fullName} deleted user ${user.fullName} (${user.role})`,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    await user.deleteOne();

    res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET ALL APPOINTMENTS (admin view)
export const getAllAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find()
      .populate("patient", "fullName email avatar phone")
      .populate({
        path: "doctor",
        populate: {
          path: "user",
          select: "fullName email avatar phone",
        },
        select: "specialty fees user",
      })
      .sort({ appointmentDate: -1 });

    res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET ANALYTICS
export const getAnalytics = async (req, res) => {
  try {
    // Monthly consultations for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyConsultations = await Appointment.aggregate([
      {
        $match: {
          appointmentDate: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$appointmentDate" },
            month: { $month: "$appointmentDate" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    // Doctor specialty distribution
    const specialtyDistribution = await Doctor.aggregate([
      {
        $group: {
          _id: "$specialty",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    // Appointment status distribution
    const statusDistribution = await Appointment.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    // Format monthly data
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];

    const formattedMonthly = monthlyConsultations.map((item) => ({
      label: `${months[item._id.month - 1]} ${item._id.year}`,
      count: item.count,
    }));

    const formattedSpecialties = specialtyDistribution.map((item) => ({
      specialty: item._id || "Unknown",
      count: item.count,
    }));

    const formattedStatus = statusDistribution.map((item) => ({
      status: item._id,
      count: item.count,
    }));

    res.status(200).json({
      success: true,
      analytics: {
        monthlyConsultations: formattedMonthly,
        specialtyDistribution: formattedSpecialties,
        statusDistribution: formattedStatus,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET AUDIT LOGS
export const getAuditLogs = async (req, res) => {
  try {
    const logs = await AuditLog.find()
      .populate("user", "fullName email role")
      .sort({ createdAt: -1 })
      .limit(200);

    res.status(200).json({
      success: true,
      count: logs.length,
      logs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET ALL CONVERSATIONS (admin oversight for live chat)
export const getAdminConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find()
      .populate("patient", "fullName email avatar")
      .populate("doctor", "fullName email avatar specialty")
      .sort({ lastMessageAt: -1 });

    res.status(200).json({
      success: true,
      count: conversations.length,
      conversations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};