import Prescription from "../models/Prescription.js";
import Consultation from "../models/Consultation.js";
import { io, sendNotification } from "../socket/socket.js";

export const createPrescription = async (req, res) => {
  try {
    const doctorUserId = req.user._id || req.user.id;
    const {
      patient,
      consultation: consultationId,
      appointment: appointmentId,
      diagnosis,
      medicines,
      medications,
      instructions,
    } = req.body;

    const rawList = Array.isArray(medicines) && medicines.length > 0
      ? medicines
      : Array.isArray(medications) && medications.length > 0
      ? medications
      : [];

    if (rawList.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one medicine is required",
      });
    }

    // Clean and normalize medicine objects
    const cleanedMedicines = rawList.map((item) => ({
      name: item.name || item.medicineName || "Prescribed Medicine",
      medicineName: item.medicineName || item.name || "Prescribed Medicine",
      dosage: item.dosage || "As prescribed",
      frequency: item.frequency || "Once daily",
      duration: item.duration || "Per doctor instruction",
      instructions: item.instructions || "",
    }));

    // Handle consultation reference safely
    let validConsultationId = null;
    if (consultationId) {
      const existingConsultation = await Consultation.findById(consultationId);
      if (existingConsultation) {
        validConsultationId = existingConsultation._id;
      }
    }

    const newPrescription = new Prescription({
      doctor: doctorUserId,
      patient,
      consultation: validConsultationId,
      appointment: appointmentId || null,
      diagnosis: diagnosis || "General diagnosis",
      medicines: cleanedMedicines,
      instructions: instructions || "",
    });

    await newPrescription.save();

    // Notify patient about new prescription
    sendNotification(io, patient?.toString?.() || patient, "patient", {
      type: "prescription-created",
      message: "A new prescription has been added for you.",
      prescriptionId: newPrescription._id,
    });

    const populated = await Prescription.findById(newPrescription._id)
      .populate("patient", "fullName email")
      .populate("doctor", "fullName specialty");

    return res.status(201).json({
      success: true,
      prescription: populated,
    });
  } catch (error) {
    console.error("CREATE PRESCRIPTION ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create prescription",
    });
  }
};


// GET MY PRESCRIPTIONS - PATIENT
export const getMyPrescriptions = async (req, res) => {
  try {
    const { page, limit, filter, search } = req.query;

    // Backward compatibility: if no pagination or filter parameters, return all
    if (!page && !limit && !filter && !search) {
      const prescriptions = await Prescription.find({
        patient: req.user._id,
      })
        .populate("doctor", "fullName specialty avatar")
        .populate("consultation", "diagnosis symptoms")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: prescriptions.length,
        prescriptions,
      });
    }

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;

    const query = {
      patient: req.user._id,
    };

    if (filter && filter !== "all") {
      if (filter.toLowerCase() === "active") {
        query.active = { $ne: false };
        query.status = { $ne: "completed" };
      } else if (filter.toLowerCase() === "completed") {
        query.$or = [{ active: false }, { status: "completed" }];
      }
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      const matchingDoctors = await User.find({
        fullName: searchRegex,
        role: "doctor",
      })
        .select("_id")
        .lean();
      const doctorIds = matchingDoctors.map((d) => d._id);

      const searchConditions = [
        { diagnosis: searchRegex },
        { "medicines.name": searchRegex },
        { "medicines.medicineName": searchRegex },
      ];

      if (doctorIds.length > 0) {
        searchConditions.push({ doctor: { $in: doctorIds } });
      }

      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchConditions }];
        delete query.$or;
      } else {
        query.$or = searchConditions;
      }
    }

    const [totalCount, activeCount, completedCount, total, prescriptions] =
      await Promise.all([
        Prescription.countDocuments({ patient: req.user._id }),
        Prescription.countDocuments({
          patient: req.user._id,
          active: { $ne: false },
          status: { $ne: "completed" },
        }),
        Prescription.countDocuments({
          patient: req.user._id,
          $or: [{ active: false }, { status: "completed" }],
        }),
        Prescription.countDocuments(query),
        Prescription.find(query)
          .populate("doctor", "fullName specialty avatar")
          .populate("consultation", "diagnosis symptoms")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum),
      ]);

    const totalPages = Math.ceil(total / limitNum);

    res.status(200).json({
      success: true,
      count: prescriptions.length,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages,
      hasMore: pageNum < totalPages,
      counts: {
        all: totalCount,
        active: activeCount,
        completed: completedCount,
      },
      prescriptions,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET DOCTOR PRESCRIPTIONS
export const getDoctorPrescriptions = async (req, res) => {
  try {
    const prescriptions =
      await Prescription.find({
        doctor: req.user._id,
      })
        .populate(
          "patient",
          "fullName email phone avatar"
        )
        .populate(
          "consultation",
          "diagnosis symptoms"
        )
        .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: prescriptions.length,
      prescriptions,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET SINGLE PRESCRIPTION
export const getPrescriptionById = async (req, res) => {
  try {
    const prescription =
      await Prescription.findById(req.params.id)
        .populate(
          "patient",
          "fullName email phone avatar"
        )
        .populate(
          "doctor",
          "fullName specialty avatar"
        )
        .populate(
          "consultation",
          "diagnosis symptoms notes"
        );

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: "Prescription not found",
      });
    }

    if (
      req.user.role !== "admin" &&
      prescription.patient._id.toString() !==
        req.user._id.toString() &&
      prescription.doctor._id.toString() !==
        req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    res.status(200).json({
      success: true,
      prescription,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE PRESCRIPTION
export const updatePrescription = async (req, res) => {
  try {
    const prescription =
      await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: "Prescription not found",
      });
    }

    if (
      prescription.doctor.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Only doctor can update prescription",
      });
    }

    const {
      medicines,
      instructions,
      followUpDate,
    } = req.body;

    if (medicines !== undefined) {
      prescription.medicines = medicines;
    }

    if (instructions !== undefined) {
      prescription.instructions = instructions;
    }

    if (followUpDate !== undefined) {
      prescription.followUpDate = followUpDate;
    }

    await prescription.save();

    res.status(200).json({
      success: true,
      message: "Prescription updated successfully",
      prescription,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// DELETE PRESCRIPTION
export const deletePrescription = async (req, res) => {
  try {
    const prescription =
      await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: "Prescription not found",
      });
    }

    if (
      req.user.role !== "admin" &&
      prescription.doctor.toString() !==
        req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    await prescription.deleteOne();

    res.status(200).json({
      success: true,
      message: "Prescription deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// refill prescription
export const requestRefillController = async (req, res) => {
  try {
    const { id } = req.params;
    const patientUserId = req.user._id || req.user.id;

    const prescription = await Prescription.findById(id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: "Prescription record not found",
      });
    }

    // Verify ownership
    if (prescription.patient.toString() !== patientUserId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to refill this prescription",
      });
    }

    // Check if refills are available
    if (prescription.refillsRemaining <= 0) {
      return res.status(400).json({
        success: false,
        message: "No refills remaining. Please book a doctor consultation.",
      });
    }

    // Decrement refills count
    prescription.refillsRemaining -= 1;
    if (prescription.refillsRemaining === 0) {
      prescription.active = false;
    }

    await prescription.save();

    const updatedPrescription = await Prescription.findById(prescription._id)
      .populate("patient", "fullName email")
      .populate("doctor", "fullName specialty");

    return res.status(200).json({
      success: true,
      message: "Refill request processed successfully",
      prescription: updatedPrescription,
    });
  } catch (error) {
    console.error("REFILL PRESCRIPTION ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to process refill",
    });
  }
};