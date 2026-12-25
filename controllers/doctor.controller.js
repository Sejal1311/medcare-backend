import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import Specialization from "../models/Specialization.js";
import DoctorAvailability from "../models/DoctorAvailability.js";
// ==========================================
// GET ALL DOCTORS
// ==========================================
 

export const getDoctors = async (req, res) => {
  try {
    const { specialty, search, page, limit } = req.query;

    const filter = {
      role: "doctor",
    };

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      const matchingDoctors = await Doctor.find({ specialty: searchRegex })
        .select("user")
        .lean();
      const doctorUserIds = matchingDoctors.map((d) => d.user).filter(Boolean);

      filter.$or = [
        {
          fullName: searchRegex,
        },
        {
          specialty: searchRegex,
        },
        {
          _id: { $in: doctorUserIds },
        },
      ];
    }

    const users = await User.find(filter)
      .select("-password -refreshToken")
      .sort({ createdAt: -1 })
      .lean();

    let doctors = await Promise.all(
      users.map(async (user) => {
        const doctor = await Doctor.findOne({
          user: user._id,
        }).lean();

        let availableDays = [];
        if (doctor?._id) {
          const availabilities = await DoctorAvailability.find({
            doctor: doctor._id,
            isAvailable: true,
          })
            .select("day")
            .lean();
          availableDays = availabilities.map((a) => a.day);
        }

        return {
          ...user,
          doctorId: doctor?._id || null,
          specialty: doctor?.specialty || user.specialty || "",
          qualification: doctor?.qualification || "",
          experience: doctor?.experience ?? null,
          licenseNumber: doctor?.licenseNumber || "",
          about: doctor?.about || "",
          fees: doctor?.fees ?? null,
          consultationType: doctor?.consultationType || ["in-person"],
          languages: doctor?.languages || [],
          clinicName: doctor?.clinicName || "",
          clinicAddress: doctor?.clinicAddress || "",
          isAvailable: doctor?.isAvailable ?? true,
          rating: doctor?.rating ?? 0,
          totalReviews: doctor?.totalReviews ?? 0,
          availableDays,
        };
      })
    );

    if (specialty && specialty !== "All") {
      doctors = doctors.filter(
        (doc) =>
          doc.specialty &&
          doc.specialty.toLowerCase().includes(specialty.toLowerCase())
      );
    }

    const total = doctors.length;

    // If neither page nor limit is provided, return all doctors (backward compatibility)
    if (!page && !limit) {
      return res.status(200).json({
        success: true,
        count: doctors.length,
        total,
        doctors,
      });
    }

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const startIndex = (pageNum - 1) * limitNum;
    const paginatedDoctors = doctors.slice(startIndex, startIndex + limitNum);
    const totalPages = Math.ceil(total / limitNum);

    res.status(200).json({
      success: true,
      count: paginatedDoctors.length,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages,
      hasMore: pageNum < totalPages,
      doctors: paginatedDoctors,
    });
  } catch (error) {
    console.error("GET DOCTORS ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// GET DOCTOR BY ID
// ==========================================

export const getDoctorById = async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      role: "doctor",
    })
      .select("-password -refreshToken")
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    const doctorProfile = await Doctor.findOne({
      user: user._id,
    }).lean();

    let availableDays = [];
    if (doctorProfile?._id) {
      const availabilities = await DoctorAvailability.find({
        doctor: doctorProfile._id,
        isAvailable: true,
      })
        .select("day")
        .lean();
      availableDays = availabilities.map((a) => a.day);
    }

    const doctor = {
      ...user,
      doctorId: doctorProfile?._id || null,
      specialty: doctorProfile?.specialty || user.specialty || "",
      qualification: doctorProfile?.qualification || "",
      experience: doctorProfile?.experience ?? null,
      licenseNumber: doctorProfile?.licenseNumber || "",
      about: doctorProfile?.about || "",
      fees: doctorProfile?.fees ?? null,
      consultationType: doctorProfile?.consultationType || ["in-person"],
      languages: doctorProfile?.languages || [],
      clinicName: doctorProfile?.clinicName || "",
      clinicAddress: doctorProfile?.clinicAddress || "",
      isAvailable: doctorProfile?.isAvailable ?? true,
      rating: doctorProfile?.rating ?? 0,
      totalReviews: doctorProfile?.totalReviews ?? 0,
      availableDays,
    };

    res.status(200).json({
      success: true,
      doctor,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// ==========================================
// GET MY DOCTOR PROFILE
// ==========================================
export const getDoctorProfile = async (req, res) => {
  try {
    const user = await User.findOne({

      _id: req.user._id,
      role: "doctor",
    }).select("-password -refreshToken");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    const doctor = await Doctor.findOne({
      user: user._id,
    }).populate("specialty", "name");

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor professional profile not found",
      });
    }

    res.status(200).json({
      success: true,
      profile: {
        user,
        doctor,
      },
    });
  } catch (error) {
    console.error("GET DOCTOR PROFILE ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// UPDATE MY DOCTOR PROFILE
// ==========================================

// ==========================================
// UPDATE MY DOCTOR PROFILE
// ==========================================

export const updateDoctorProfile = async (req, res) => {
  try {
    const {
      fullName,
      phone,
      dateOfBirth,
      gender,
      bloodGroup,
      address,

      // Doctor professional information
      specialty,
      qualification,
      experience,
      licenseNumber,
      registrationNumber,
      licenseAuthority,
      licenseExpiryDate,
      fees,
      consultationType,
      languages,
      isAvailable,

      // Clinic
      clinicName,
      clinicAddress,

      // Other
      about,

      // Insurance
      insuranceProvider,
      insurancePolicyNumber,
      insuranceExpiryDate,
    } = req.body;

    // ==========================================
    // FIND USER
    // ==========================================

    const user = await User.findOne({
      _id: req.user._id,
      role: "doctor",
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    // ==========================================
    // UPDATE USER FIELDS
    // ==========================================

    if (fullName !== undefined && fullName.trim() !== "") {
      user.fullName = fullName.trim();
    }

    if (phone !== undefined && phone.trim() !== "") {
      const existingPhone = await User.findOne({
        phone: phone.trim(),
        _id: { $ne: user._id },
      });

      if (existingPhone) {
        return res.status(400).json({
          success: false,
          message: "Phone number already in use",
        });
      }

      user.phone = phone.trim();
    }

    if (dateOfBirth !== undefined && dateOfBirth !== "") {
      user.dateOfBirth = dateOfBirth;
    }

    if (gender !== undefined && gender !== "") {
      user.gender = gender;
    }

    if (bloodGroup !== undefined && bloodGroup !== "") {
      user.bloodGroup = bloodGroup;
    }

    if (address !== undefined) {
      user.address = address.trim();
    }

    // ==========================================
    // AVATAR
    // ==========================================

    if (req.file) {
      user.avatar = `/uploads/${req.file.filename}`;
    }

    await user.save();

    // ==========================================
    // FIND DOCTOR PROFILE
    // ==========================================

    const doctor = await Doctor.findOne({
      user: user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor professional profile not found",
      });
    }

    // ==========================================
    // UPDATE SPECIALTY
    // ==========================================

    if (specialty !== undefined && specialty.trim() !== "") {
      doctor.specialty = specialty.trim();
    }

    // ==========================================
    // PROFESSIONAL INFORMATION
    // ==========================================

    if (
      qualification !== undefined &&
      qualification.trim() !== ""
    ) {
      doctor.qualification = qualification.trim();
    }

    if (experience !== undefined && experience !== "") {
      doctor.experience = Number(experience);
    }

    if (
      licenseNumber !== undefined &&
      licenseNumber.trim() !== ""
    ) {
      doctor.licenseNumber = licenseNumber.trim();
    }

    if (
      registrationNumber !== undefined &&
      registrationNumber.trim() !== ""
    ) {
      doctor.registrationNumber =
        registrationNumber.trim();
    }

    if (
      licenseAuthority !== undefined &&
      licenseAuthority.trim() !== ""
    ) {
      doctor.licenseAuthority =
        licenseAuthority.trim();
    }

    if (
      licenseExpiryDate !== undefined &&
      licenseExpiryDate !== ""
    ) {
      doctor.licenseExpiryDate = licenseExpiryDate;
    }

    if (fees !== undefined && fees !== "") {
      doctor.fees = Number(fees);
    }

    // ==========================================
    // CONSULTATION TYPE
    // ==========================================

    if (consultationType !== undefined) {
      try {
        const parsedConsultationType =
          typeof consultationType === "string"
            ? JSON.parse(consultationType)
            : consultationType;

        if (Array.isArray(parsedConsultationType)) {
          doctor.consultationType =
            parsedConsultationType;
        }
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: "Invalid consultation type format",
        });
      }
    }

    // ==========================================
    // LANGUAGES
    // ==========================================

    if (languages !== undefined) {
      try {
        const parsedLanguages =
          typeof languages === "string"
            ? JSON.parse(languages)
            : languages;

        if (Array.isArray(parsedLanguages)) {
          doctor.languages = parsedLanguages;
        }
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: "Invalid languages format",
        });
      }
    }

    // ==========================================
    // AVAILABILITY
    // ==========================================

    if (isAvailable !== undefined) {
      doctor.isAvailable =
        isAvailable === true ||
        isAvailable === "true";
    }

    // ==========================================
    // CLINIC INFORMATION
    // ==========================================

    if (clinicName !== undefined) {
      doctor.clinicName = clinicName.trim();
    }

    if (clinicAddress !== undefined) {
      doctor.clinicAddress = clinicAddress.trim();
    }

    // ==========================================
    // ABOUT
    // ==========================================

    if (about !== undefined) {
      doctor.about = about.trim();
    }

    // ==========================================
    // INSURANCE
    // ==========================================

    if (
      insuranceProvider !== undefined ||
      insurancePolicyNumber !== undefined ||
      insuranceExpiryDate !== undefined
    ) {
      doctor.insurance = {
        provider:
          insuranceProvider !== undefined
            ? insuranceProvider.trim()
            : doctor.insurance?.provider || "",

        policyNumber:
          insurancePolicyNumber !== undefined
            ? insurancePolicyNumber.trim()
            : doctor.insurance?.policyNumber || "",

        expiryDate:
          insuranceExpiryDate !== undefined &&
          insuranceExpiryDate !== ""
            ? insuranceExpiryDate
            : doctor.insurance?.expiryDate || null,
      };
    }

    // ==========================================
    // SAVE DOCTOR
    // ==========================================

    await doctor.save();

    // ==========================================
    // GET UPDATED PROFILE
    // ==========================================

    const updatedUser = await User.findById(user._id)
      .select("-password -refreshToken");

    const updatedDoctor = await Doctor.findOne({
      user: user._id,
    }).populate("specialty", "name");

    // ==========================================
    // RESPONSE
    // ==========================================

    return res.status(200).json({
      success: true,
      message: "Doctor profile updated successfully",
      profile: {
        user: updatedUser,
        doctor: updatedDoctor,
      },
    });
  } catch (error) {
    console.error(
      "UPDATE DOCTOR PROFILE ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// CREATE DOCTOR - ADMIN
// ==========================================

export const createDoctor = async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      phone,
      specialty,
    } = req.body;

    // Check email
    const existingUser = await User.findOne({
      email,
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Email already registered",
      });
    }

    // Check phone
    const existingPhone = await User.findOne({
      phone,
    });

    if (existingPhone) {
      return res.status(400).json({
        success: false,
        message: "Phone number already registered",
      });
    }

    const bcrypt = await import("bcryptjs");

    const hashedPassword =
      await bcrypt.default.hash(password, 12);

    const doctor = await User.create({
      fullName,
      email,
      password: hashedPassword,
      phone,
      role: "doctor",
      specialty,
      avatar: req.file
        ? `/uploads/${req.file.filename}`
        : null,
    });

    res.status(201).json({
      success: true,
      message: "Doctor created successfully",
      doctor: {
        id: doctor._id,
        fullName: doctor.fullName,
        email: doctor.email,
        phone: doctor.phone,
        role: doctor.role,
        specialty: doctor.specialty,
        avatar: doctor.avatar,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// UPDATE DOCTOR - ADMIN
// ==========================================

export const updateDoctor = async (req, res) => {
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

    const {
      fullName,
      phone,
      specialty,
    } = req.body;

    if (fullName !== undefined) {
      doctor.fullName = fullName;
    }

    if (phone !== undefined) {
      doctor.phone = phone;
    }

    if (specialty !== undefined) {
      doctor.specialty = specialty;
    }

    if (req.file) {
      doctor.avatar = `/uploads/${req.file.filename}`;
    }

    await doctor.save();

    res.status(200).json({
      success: true,
      message: "Doctor updated successfully",
      doctor,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// DELETE DOCTOR - ADMIN
// ==========================================

export const deleteDoctor = async (req, res) => {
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

    await doctor.deleteOne();

    res.status(200).json({
      success: true,
      message: "Doctor deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// APPROVE DOCTOR
// ==========================================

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
    doctor.isBlocked = false;

    await doctor.save();

    res.status(200).json({
      success: true,
      message: "Doctor approved successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// REJECT DOCTOR
// ==========================================

export const rejectDoctor = async (req, res) => {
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

    doctor.isApproved = false;

    await doctor.save();

    res.status(200).json({
      success: true,
      message: "Doctor rejected successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};