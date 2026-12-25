import User from "../models/User.js";
import Payment from "../models/Payment.js";

// GET CURRENT USER'S SUBSCRIPTION & VIDEO CALL ELIGIBILITY
export const getSubscriptionStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "subscription videoConsultationTrial role fullName email"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Check if subscription is active and not expired
    let isPremium = false;
    const sub = user.subscription || {};

    if (
      sub.status === "active" &&
      ["monthly", "annual", "pro", "premium"].includes(sub.plan)
    ) {
      if (sub.endDate && new Date(sub.endDate) < new Date()) {
        user.subscription.status = "expired";
        await user.save();
        isPremium = false;
      } else {
        isPremium = true;
      }
    }

    const hasUsedFreeTrial = Boolean(
      user.videoConsultationTrial?.hasUsedFreeTrial
    );
    const isFreeTrial = !isPremium && !hasUsedFreeTrial;
    const canStartVideoCall = isPremium || !hasUsedFreeTrial;

    return res.status(200).json({
      success: true,
      subscription: user.subscription,
      isPremium,
      hasUsedFreeTrial,
      isFreeTrial,
      canStartVideoCall,
      trialLimitSeconds: 300, // 5 minutes free trial
      trialAppointmentId: user.videoConsultationTrial?.trialAppointmentId,
      plans: [
        {
          id: "monthly",
          name: "Video Consultation Pass",
          price: 100,
          period: "month",
          popular: true,
          description: "Unlimited HD Video Consultations for 30 days",
          features: [
            "Unlimited Doctor Video Calls",
            "No 5-minute time limits",
            "Certified Medical Specialists",
            "Instant Digital Prescriptions",
          ],
        },
        {
          id: "annual",
          name: "Annual Care+ Pass",
          price: 999,
          period: "year",
          description: "All-Year Unlimited Video Consultations",
          features: [
            "Unlimited Doctor Video Calls (1 Year)",
            "Family Member Consultations",
            "24/7 Priority Emergency Access",
            "Free Diagnostic Review",
          ],
        },
      ],
    });
  } catch (error) {
    console.error("GET SUBSCRIPTION STATUS ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// SUBSCRIBE TO A PLAN (ACTIVATE PREMIUM)
export const subscribeToPlan = async (req, res) => {
  try {
    const { plan = "monthly", paymentMethod = "upi" } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const isAnnual = plan === "annual";
    const amount = isAnnual ? 999 : 100;
    const durationDays = isAnnual ? 365 : 30;

    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

    user.subscription = {
      plan,
      status: "active",
      startDate,
      endDate,
      amountPaid: amount,
    };

    await user.save();

    return res.status(200).json({
      success: true,
      message: `Successfully subscribed to MedCare ${isAnnual ? "Annual" : "Monthly"} Premium!`,
      subscription: user.subscription,
      isPremium: true,
    });
  } catch (error) {
    console.error("SUBSCRIBE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// COMPLETE FREE TRIAL (MARK 1-TIME FREE CALL AS USED)
export const completeFreeTrial = async (req, res) => {
  try {
    const { appointmentId, patientId } = req.body;
    let targetUserId = patientId || req.user._id;

    // If appointmentId is provided, mark trial as completed on the appointment
    if (appointmentId) {
      try {
        const Appointment = (await import("../models/Appointment.js")).default;
        const apt = await Appointment.findById(appointmentId);
        if (apt) {
          if (!apt.videoCallTrial) {
            apt.videoCallTrial = {};
          }
          apt.videoCallTrial.hasUsedFreeTrial = true;
          apt.videoCallTrial.callEndedAt = new Date();
          await apt.save();

          if (apt.patient) {
            targetUserId = apt.patient._id || apt.patient;
          }
        }
      } catch (aptErr) {
        console.warn("Could not find appointment for trial completion:", aptErr.message);
      }
    }

    const user = await User.findById(targetUserId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Patient user not found",
      });
    }

    if (!user.videoConsultationTrial) {
      user.videoConsultationTrial = {};
    }

    user.videoConsultationTrial.hasUsedFreeTrial = true;
    user.videoConsultationTrial.trialUsedAt = new Date();
    if (appointmentId) {
      user.videoConsultationTrial.trialAppointmentId = appointmentId;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "1-time free video consultation trial completed.",
      hasUsedFreeTrial: true,
    });
  } catch (error) {
    console.error("COMPLETE FREE TRIAL ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
