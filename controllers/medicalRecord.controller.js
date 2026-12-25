import MedicalRecord from "../models/MedicalRecord.js";
import User from "../models/User.js";


// CREATE MEDICAL RECORD
export const createMedicalRecord = async (req, res) => {
  try {
    const {
      patient,
      bloodGroup,
      allergies,
      chronicConditions,
      pastSurgeries,
      familyHistory,
    } = req.body;

    const patientExists = await User.findOne({
      _id: patient,
      role: "patient",
    });

    if (!patientExists) {
      return res.status(404).json({
        success: false,
        message: "Patient not found",
      });
    }

    const existingRecord = await MedicalRecord.findOne({
      patient,
    });

    if (existingRecord) {
      return res.status(400).json({
        success: false,
        message: "Medical record already exists",
      });
    }

    const record = await MedicalRecord.create({
      patient,
      bloodGroup,
      allergies,
      chronicConditions,
      pastSurgeries,
      familyHistory,
    });

    res.status(201).json({
      success: true,
      message: "Medical record created successfully",
      record,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET MY MEDICAL RECORD
export const getMyMedicalRecord = async (req, res) => {
  try {
    const record = await MedicalRecord.findOne({
      patient: req.user._id,
    }).populate(
      "patient",
      "fullName email phone"
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found",
      });
    }

    res.status(200).json({
      success: true,
      record,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET PATIENT MEDICAL RECORD
export const getPatientMedicalRecord = async (
  req,
  res
) => {
  try {
    const record = await MedicalRecord.findOne({
      patient: req.params.patientId,
    }).populate(
      "patient",
      "fullName email phone"
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found",
      });
    }

    res.status(200).json({
      success: true,
      record,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE MEDICAL RECORD
export const updateMedicalRecord = async (
  req,
  res
) => {
  try {
    const record =
      await MedicalRecord.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found",
      });
    }

    if (
      record.patient.toString() !==
        req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const {
      bloodGroup,
      allergies,
      chronicConditions,
      pastSurgeries,
      familyHistory,
    } = req.body;

    if (bloodGroup !== undefined) {
      record.bloodGroup = bloodGroup;
    }

    if (allergies !== undefined) {
      record.allergies = allergies;
    }

    if (chronicConditions !== undefined) {
      record.chronicConditions = chronicConditions;
    }

    if (pastSurgeries !== undefined) {
      record.pastSurgeries = pastSurgeries;
    }

    if (familyHistory !== undefined) {
      record.familyHistory = familyHistory;
    }

    await record.save();

    res.status(200).json({
      success: true,
      message: "Medical record updated successfully",
      record,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// ------------------

 
export const getMyMedicalRecords = async (req, res) => {
  try {
    const patientId = req.user._id || req.user.id;

    const records = await MedicalRecord.find({ patient: patientId })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      records: records || [],
    });
  } catch (error) {
    console.error("GET MEDICAL RECORDS ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Server error retrieving medical records",
      error: error.message,
    });
  }
};

 

export const deleteMedicalRecord = async (req, res) => {
  try {
    const { id } = req.params;
    await MedicalRecord.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "Record deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getMedicalRecordById = async (req, res) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ success: false, message: "Record not found" });
    }
    return res.status(200).json({ success: true, record });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};