import { io } from "../socket/socket.js";
import Appointment from "../models/Appointment.js";
import User from "../models/User.js";
import DoctorAvailability from "../models/DoctorAvailability.js";
 import createNotification from "../utils/createNotification.js";
import Doctor from "../models/Doctor.js";
import { generateAgoraRtcToken } from "../utils/agoraToken.js";
 

// BOOK APPOINTMENT
export const createAppointment = async (req, res) => {
  try {
    const {
      doctor,
      availability: availabilityId,
      appointmentDate,
      startTime,
      endTime,
      reason,
      appointmentType,
    } = req.body;

    // ==========================================
    // 1. CHECK DOCTOR
    // ==========================================

    const doctorExists = await Doctor.findById(doctor).populate("user");

    if (!doctorExists) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // if (
    //   doctorExists.user.isBlocked ||
    //   !doctorExists.user.isApproved
    // ) {
    //   return res.status(404).json({
    //     success: false,
    //     message: "Doctor not available",
    //   });
    // }

    // ==========================================
    // 2. GET DAY FROM APPOINTMENT DATE
    // ==========================================

    const date = new Date(`${appointmentDate}T00:00:00`);

    if (isNaN(date.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment date",
      });
    }

    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    const dayOfWeek = days[date.getDay()];

    // ==========================================
    // 3. FIND AVAILABILITY
    // ==========================================

    const availability = await DoctorAvailability.findOne({
      _id: availabilityId,
      doctor,
      day: dayOfWeek,
      isAvailable: true,
    });

    if (!availability) {
      return res.status(400).json({
        success: false,
        message: `Doctor is not available on ${dayOfWeek}`,
      });
    }

    // ==========================================
    // 4. CHECK SELECTED TIME SLOT
    // ==========================================

    const selectedSlot = availability.slots.find(
      (slot) =>
        slot.startTime === startTime &&
        slot.endTime === endTime
    );

    if (!selectedSlot) {
      return res.status(400).json({
        success: false,
        message: "Selected time slot is not available",
      });
    }

    // ==========================================
    // 5. CHECK SLOT ALREADY BOOKED
    // ==========================================

    const existingAppointment =
      await Appointment.findOne({
        patient: req.user._id,
        doctor,
        appointmentDate: new Date(
          `${appointmentDate}T00:00:00`
        ),
        startTime,
        status: {
          $nin: ["cancelled", "rejected"],
        },
      });

    if (existingAppointment) {
      return res.status(400).json({
        success: false,
        message: "This appointment slot is already booked by you",
      });
    }

    // ==========================================
    // 6. CREATE APPOINTMENT
    // ==========================================

    const appointment = await Appointment.create({
      patient: req.user._id,
      doctor,
      availability: availability._id,
      appointmentDate: new Date(
        `${appointmentDate}T00:00:00`
      ),
      startTime,
      endTime,
      reason,
      appointmentType,
      status: "pending",
    });

    // ==========================================
    // 7. NOTIFY DOCTOR
    // ==========================================
 

  try {
  const notification = await createNotification({
    recipient: doctorExists.user._id,
    sender: req.user._id,
    type: "appointment_booked",
    title: "New Appointment Request",
    message: `You have a new appointment request from ${req.user.fullName}.`,
    relatedAppointment: appointment._id,
  });

   // Send real-time notification to doctor
  io.to(`doctor:${doctor}`).emit(
    "notification:new",
    notification 
  );
 
} catch (notificationError) {
  console.error(
    "Notification creation failed:",
    notificationError
  );
}

    // ==========================================
    // 8. RESPONSE
    // ==========================================

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      appointment,
    });

  } catch (error) {
    console.error(
      "CREATE APPOINTMENT ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET MY APPOINTMENTS - PATIENT
export const getMyAppointments = async (req, res) => {
  try {
    const { page, limit, status, search } = req.query;

    // Backward compatibility: if no pagination or filter parameters, return all
    if (!page && !limit && !status && !search) {
      const appointment = await Appointment.find({
        patient: req.user._id,
      })
        .populate({
          path: "doctor",
          populate: { path: "user", select: "fullName email avatar specialty" },
          select: "specialty fees clinicName clinicAddress user",
        })
        .sort({ appointmentDate: -1, createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: appointment.length,
        appointment,
      });
    }

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;

    const query = {
      patient: req.user._id,
    };

    if (status && status !== "All") {
      const statusLower = status.toLowerCase();
      if (statusLower === "upcoming") {
        query.status = { $in: ["pending", "confirmed"] };
      } else if (statusLower === "completed") {
        query.status = "completed";
      } else if (statusLower === "cancelled") {
        query.status = { $in: ["cancelled", "rejected"] };
      } else {
        query.status = statusLower;
      }
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      const matchingUsers = await User.find({
        fullName: searchRegex,
      })
        .select("_id")
        .lean();
      const userIds = matchingUsers.map((u) => u._id);

      const matchingDoctors = await Doctor.find({
        $or: [{ specialty: searchRegex }, { user: { $in: userIds } }],
      })
        .select("_id")
        .lean();
      const doctorIds = matchingDoctors.map((d) => d._id);

      query.$or = [{ reason: searchRegex }, { doctor: { $in: doctorIds } }];
    }

    const [allCount, upcomingCount, completedCount, cancelledCount, total, appointment] =
      await Promise.all([
        Appointment.countDocuments({ patient: req.user._id }),
        Appointment.countDocuments({
          patient: req.user._id,
          status: { $in: ["pending", "confirmed"] },
        }),
        Appointment.countDocuments({
          patient: req.user._id,
          status: "completed",
        }),
        Appointment.countDocuments({
          patient: req.user._id,
          status: { $in: ["cancelled", "rejected"] },
        }),
        Appointment.countDocuments(query),
        Appointment.find(query)
          .populate({
            path: "doctor",
            populate: {
              path: "user",
              select: "fullName email avatar specialty",
            },
            select: "specialty fees clinicName clinicAddress user",
          })
          .sort({ appointmentDate: -1, createdAt: -1 })
          .skip(skip)
          .limit(limitNum),
      ]);

    const totalPages = Math.ceil(total / limitNum);

    res.status(200).json({
      success: true,
      count: appointment.length,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages,
      hasMore: pageNum < totalPages,
      counts: {
        All: allCount,
        Upcoming: upcomingCount,
        Completed: completedCount,
        Cancelled: cancelledCount,
      },
      appointment,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};



// GET DOCTOR APPOINTMENTS
 
export const getDoctorAppointments = async (req, res) => {
  try {
    const doctorProfile = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctorProfile) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    const appointments = await Appointment.find({
      doctor: doctorProfile._id,
    })
      .populate(
        "patient",
        "fullName email phone avatar"
      )
      .sort({
        createdAt : 1,
      });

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



// GET SINGLE APPOINTMENT
export const getAppointmentById = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate("doctor")
      .populate("patient")
      .populate("availability");

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // PATIENT AUTHORIZATION
    if (req.user.role === "patient") {
      if (
        appointment.patient._id.toString() !==
        req.user._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
        });
      }
    }

    // DOCTOR AUTHORIZATION
    if (req.user.role === "doctor") {
      if (
        appointment.doctor.user.toString() !==
        req.user._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
        });
      }
    }

    return res.status(200).json({
      success: true,
      appointment,
    });

  } catch (error) {
    console.error(
      "Get appointment by ID error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to get appointment",
    });
  }
};


 // UPDATE APPOINTMENT STATUS
export const updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      "confirmed",
      "completed",
      "rejected",
    ];

    // 1. Validate status
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status",
      });
    }

    // 2. Find appointment
    const appointment = await Appointment.findById(
      req.params.id
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // 3. Admin can update directly
    if (req.user.role === "admin") {
      appointment.status = status;

      await appointment.save();

      return res.status(200).json({
        success: true,
        message: "Appointment status updated",
        appointment,
      });
    }

    // 4. Get doctor profile
    const doctorProfile = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctorProfile) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    // 5. Check appointment belongs to this doctor
    if (
      appointment.doctor.toString() !==
      doctorProfile._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    // 6. Update status
    appointment.status = status;

    await appointment.save();

    // 7. Notification
    await createNotification({
       recipient: appointment.patient,
      sender: req.user._id,
      type: "appointment_booked",
      title: `Appointment ${status}`,
      message: `Your appointment has been ${status} by the doctor.`,
      relatedAppointment: appointment._id,
    });

    // 8. Response
    res.status(200).json({
      success: true,
      message: "Appointment status updated",
      appointment,
    });

  } catch (error) {
    console.error(
      "UPDATE APPOINTMENT STATUS ERROR:",
      error
    );

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// CANCEL APPOINTMENT
 export const cancelAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(
      req.params.id
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // ==========================================
    // ADMIN
    // ==========================================

    if (req.user.role === "admin") {
      appointment.status = "cancelled";

      await appointment.save();

      return res.status(200).json({
        success: true,
        message: "Appointment cancelled successfully",
        appointment,
      });
    }

    // ==========================================
    // PATIENT
    // ==========================================

    if (req.user.role === "patient") {
      if (
        appointment.patient.toString() !==
        req.user._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
        });
      }
    }

    // ==========================================
    // DOCTOR
    // ==========================================

    if (req.user.role === "doctor") {
      const doctorProfile = await Doctor.findOne({
        user: req.user._id,
      });

      if (!doctorProfile) {
        return res.status(404).json({
          success: false,
          message: "Doctor profile not found",
        });
      }

      if (
        appointment.doctor.toString() !==
        doctorProfile._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
        });
      }
    }

    // ==========================================
    // STATUS CHECK
    // ==========================================

    if (
      ["completed", "cancelled"].includes(
        appointment.status
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "This appointment cannot be cancelled",
      });
    }

    // ==========================================
    // CANCEL
    // ==========================================

    appointment.status = "cancelled";

    await appointment.save();

    // ==========================================
    // NOTIFICATION
    // ==========================================

    try {
      await createNotification({
        recipient: appointment.patient,
        sender: req.user._id,
        type: "appointment_cancelled",
        title: "Appointment Cancelled",
        message:
          "Your appointment has been cancelled.",
        relatedAppointment: appointment._id,
      });
    } catch (notificationError) {
      console.error(
        "Notification creation failed:",
        notificationError
      );
    }

    // ==========================================
    // RESPONSE
    // ==========================================

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully",
      appointment,
    });

  } catch (error) {
    console.error(
      "CANCEL APPOINTMENT ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// DELETE APPOINTMENT - ADMIN
export const deleteAppointment = async (req, res) => {
  try {
    const appointment =
      await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    await appointment.deleteOne();

    res.status(200).json({
      success: true,
      message: "Appointment deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET APPOINTMENT STATISTICS FOR DOCTOR
// ==========================================
// GET DOCTOR DASHBOARD
// ==========================================

export const getDoctorDashboard = async (req, res) => {
  try {
    // ==========================================
    // 1. GET DOCTOR PROFILE
    // ==========================================

    const doctorProfile = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctorProfile) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    // ==========================================
    // 2. DATE RANGE FOR TODAY
    // ==========================================

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(
      tomorrowStart.getDate() + 1
    );

    // ==========================================
    // 3. GET ALL DOCTOR APPOINTMENTS
    // ==========================================

    const appointments = await Appointment.find({
      doctor: doctorProfile._id,
    })
      .populate(
        "patient",
        "fullName email phone avatar"
      )
      .sort({
        appointmentDate: 1,
        startTime: 1,
      });

    // ==========================================
    // 4. TOTAL APPOINTMENTS
    // ==========================================

    const totalAppointments = appointments.length;

    // ==========================================
    // 5. COMPLETED VISITS
    // ==========================================

    const completedVisits = appointments.filter(
      (appointment) =>
        appointment.status === "completed"
    ).length;

    // ==========================================
    // 6. UNIQUE PATIENTS
    // ==========================================

    const uniquePatients = new Set(
      appointments.map(
        (appointment) =>
          appointment.patient?._id?.toString()
      )
    );

    const patientsUnderCare =
      uniquePatients.size;

    // ==========================================
    // 7. TODAY UPCOMING APPOINTMENTS
    // ==========================================

    const todayUpcomingAppointments =
      appointments.filter((appointment) => {
        const appointmentDate =
          new Date(appointment.appointmentDate);

        return (
          appointmentDate >= todayStart &&
          appointmentDate < tomorrowStart &&
          ["pending", "confirmed"].includes(
            appointment.status
          )
        );
      }).length;

    // ==========================================
    // 8. COMPLETION RATE
    // ==========================================

    const completionRate =
      totalAppointments > 0
        ? Math.round(
            (completedVisits /
              totalAppointments) *
              100
          )
        : 0;

    // ==========================================
    // 9. TODAY & UPCOMING SCHEDULE
    // ==========================================

    const upcomingAppointments =
      appointments
        .filter((appointment) => {
          return (
            new Date(
              appointment.appointmentDate
            ) >= todayStart &&
            ["pending", "confirmed"].includes(
              appointment.status
            )
          );
        })
        .slice(0, 5);

    // ==========================================
    // 10. TOTAL REVENUE
    // ==========================================

    const paidAppointments =
      appointments.filter(
        (appointment) =>
          appointment.paymentStatus === "paid"
      );

    const totalRevenue =
      paidAppointments.length *
      Number(doctorProfile.fees || 0);

    // ==========================================
    // RESPONSE
    // ==========================================

    res.status(200).json({
      success: true,

      stats: {
        totalAppointments,
        completedVisits,
        totalRevenue,
        todayUpcomingAppointments,
        patientsUnderCare,
        completionRate,
      },

      upcomingAppointments,
    });
  } catch (error) {
    console.error(
      "GET DOCTOR DASHBOARD ERROR:",
      error
    );

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// GET AGORA TOKEN FOR VIDEO APPOINTMENT
// ==========================================
export const getAppointmentAgoraToken = async (req, res) => {
  try {
    const { id } = req.params;

    const appointment = await Appointment.findById(id)
      .populate("patient", "fullName email avatar")
      .populate({
        path: "doctor",
        populate: {
          path: "user",
          select: "fullName email avatar",
        },
      });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    const currentUserId = req.user._id.toString();
    const isPatient =
      appointment.patient?._id?.toString() === currentUserId ||
      appointment.patient?.toString() === currentUserId;

    let isDoctor = false;
    if (req.user.role === "doctor") {
      isDoctor = true;
    } else if (
      appointment.doctor?.user?._id?.toString() === currentUserId ||
      appointment.doctor?.user?.toString() === currentUserId ||
      appointment.doctor?._id?.toString() === currentUserId
    ) {
      isDoctor = true;
    }

    const isAdmin = req.user.role === "admin";

    if (!isPatient && !isDoctor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to join this consultation room",
      });
    }

    if (
      appointment.status === "cancelled" ||
      appointment.status === "rejected"
    ) {
      return res.status(400).json({
        success: false,
        message: `This appointment has been ${appointment.status}`,
      });
    }

    // ==========================================
    // SUBSCRIPTION & 5-MINUTE FREE TRIAL CHECK
    // ==========================================
    const patientUserObj = await User.findById(
      appointment.patient?._id || appointment.patient
    ).select("subscription videoConsultationTrial");

    const pSub = patientUserObj?.subscription;
    const patientIsPremium =
      pSub?.status === "active" &&
      ["monthly", "annual", "pro", "premium"].includes(pSub?.plan) &&
      (!pSub.endDate || new Date(pSub.endDate) >= new Date());

    // Check if THIS specific appointment's 1-time free consultation has already been used:
    const appointmentTrialUsed = Boolean(
      appointment.videoCallTrial?.hasUsedFreeTrial ||
      (appointment.status === "completed" && appointment.appointmentType === "video")
    );

    // If patient is not premium and THIS appointment's 1-time free trial was already used -> BLOCK DOUBLE CALLING:
    if (!patientIsPremium && appointmentTrialUsed) {
      return res.status(403).json({
        success: false,
        requireSubscription: true,
        message: isPatient
          ? "Your 1-time free video consultation for this appointment has expired. Please subscribe for ₹100 to continue video consultations."
          : "The 1-time free video consultation for this patient's appointment has expired. The patient must subscribe for ₹100 to continue video consultations.",
      });
    }

    const isFreeTrial = !patientIsPremium;
    const timeLimitSeconds = isFreeTrial ? 300 : null; // 5 minutes (300 seconds) limit

    const channelName = `medcare_${appointment._id}`;
    const agoraConfig = generateAgoraRtcToken({ channelName });

    return res.status(200).json({
      success: true,
      channelName: agoraConfig.channelName,
      appId: agoraConfig.appId,
      token: agoraConfig.token,
      uid: agoraConfig.uid,
      isPremium: patientIsPremium,
      isFreeTrial,
      timeLimitSeconds,
      appointment: {
        _id: appointment._id,
        appointmentType: appointment.appointmentType,
        status: appointment.status,
        appointmentDate: appointment.appointmentDate,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        reason: appointment.reason,
        patient: {
          _id: appointment.patient?._id,
          fullName: appointment.patient?.fullName,
          avatar: appointment.patient?.avatar,
        },
        doctor: {
          _id: appointment.doctor?._id,
          userId:
            appointment.doctor?.user?._id || appointment.doctor?.user,
          fullName:
            appointment.doctor?.user?.fullName ||
            appointment.doctor?.fullName ||
            "Doctor",
          avatar:
            appointment.doctor?.user?.avatar ||
            appointment.doctor?.avatar,
          specialty:
            appointment.doctor?.specialty ||
            appointment.doctor?.specialization,
        },
      },
      userRole: isDoctor ? "doctor" : isPatient ? "patient" : "admin",
    });
  } catch (error) {
    console.error("GET AGORA TOKEN ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
