import DoctorAvailability from "../models/DoctorAvailability.js";
import Doctor from "../models/Doctor.js";

// ==========================================
// GET DOCTOR AVAILABILITY
// ==========================================

export const getDoctorAvailability = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const doctor = await Doctor.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    const availability = await DoctorAvailability.find({
      doctor: doctorId,
      isAvailable: true,
    }).sort({ day: 1 });

    return res.status(200).json({
      success: true,
      availability,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ---------------------- weekly availability ----------------------
export const saveWeeklyAvailability = async (req, res) => {
  try {
    const { availability } = req.body;

    if (!Array.isArray(availability)) {
      return res.status(400).json({
        success: false,
        message: "Availability must be an array",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    const operations = availability.map((item) => ({
      updateOne: {
        filter: {
          doctor: doctor._id,
          day: item.day,
        },

        update: {
          $set: {
            doctor: doctor._id,
            day: item.day,
            slots: item.enabled
              ? item.slots
              : [],
            isAvailable: item.enabled,
          },
        },

        upsert: true,
      },
    }));

    await DoctorAvailability.bulkWrite(
      operations
    );

    const updatedAvailability =
      await DoctorAvailability.find({
        doctor: doctor._id,
      });

    res.status(200).json({
      success: true,
      message:
        "Weekly availability saved successfully",
      availability: updatedAvailability,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// CREATE AVAILABILITY
// ==========================================

export const createAvailability = async (req, res) => {
  try {
    const {
      day,
      slots,
    } = req.body;

    // Find Doctor using logged-in User
    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    const existing =
      await DoctorAvailability.findOne({
        doctor: doctor._id,
        day,
      });

    if (existing) {
      return res.status(400).json({
        success: false,
        message:
          "Availability already exists for this day",
      });
    }

    const availability =
      await DoctorAvailability.create({
        doctor: doctor._id,
        day,
        slots,
      });

    return res.status(201).json({
      success: true,
      message: "Availability created successfully",
      availability,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// UPDATE AVAILABILITY
// ==========================================

export const updateAvailability = async (req, res) => {
  try {
    const availability =
      await DoctorAvailability.findById(
        req.params.id
      );

    if (!availability) {
      return res.status(404).json({
        success: false,
        message: "Availability not found",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    if (
      availability.doctor.toString() !==
        doctor._id.toString() &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const {
      day,
      startTime,
      endTime,
      slots,
      isActive,
    } = req.body;

    if (day !== undefined) {
      availability.day = day;
    }

    if (startTime !== undefined) {
      availability.startTime = startTime;
    }

    if (endTime !== undefined) {
      availability.endTime = endTime;
    }

    if (slots !== undefined) {
      availability.slots = slots;
    }

    if (isActive !== undefined) {
      availability.isActive = isActive;
    }

    await availability.save();

    return res.status(200).json({
      success: true,
      message:
        "Availability updated successfully",
      availability,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// DELETE AVAILABILITY
// ==========================================

export const deleteAvailability = async (req, res) => {
  try {
    const availability =
      await DoctorAvailability.findById(
        req.params.id
      );

    if (!availability) {
      return res.status(404).json({
        success: false,
        message: "Availability not found",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    if (
      availability.doctor.toString() !==
        doctor._id.toString() &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    await availability.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Availability deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};