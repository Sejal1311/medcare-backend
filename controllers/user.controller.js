import bcrypt from "bcryptjs";
import User from "../models/User.js";

// GET MY PROFILE
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE MY PROFILE
export const updateProfile = async (req, res) => {
  try {
      
    const {
      fullName,
      phone,
      email,
      dateOfBirth,
      gender,
      avatar,
      bloodType,
      height,
      weight,
      allergies,
      emergencyContact,
    } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Basic information
    if (fullName !== undefined) {
      user.fullName = fullName;
    }

    if (phone !== undefined) {
      const existingPhone = await User.findOne({
        phone,
        _id: { $ne: req.user._id },
      });

      if (existingPhone) {
        return res.status(400).json({
          success: false,
          message: "Phone number already in use",
        });
      }

      user.phone = phone;
    }

    if (email !== undefined) {
      user.email = email;
    }

    if (dateOfBirth !== undefined && dateOfBirth !== "") {
      user.dateOfBirth = new Date(dateOfBirth);
    }

    // Health information
    if (gender !== undefined) {
      user.gender = gender;
    }

    if ( avatar !== undefined) {
      user.avatar = avatar;
    }

    if (bloodType !== undefined) {
      user.bloodType = bloodType;
    }

    if (height !== undefined) {
      user.height = height;
    }

    if (weight !== undefined) {
      user.weight = weight;
    }

    // Allergies
    if (allergies !== undefined) {
      user.allergies =
        typeof allergies === "string"
          ? JSON.parse(allergies)
          : allergies;
    }

    // Emergency contact
    if (emergencyContact !== undefined) {
      user.emergencyContact =
        typeof emergencyContact === "string"
          ? JSON.parse(emergencyContact)
          : emergencyContact;
    }

    // Profile photo
    if (req.file) {
      user.avatar = `/uploads/${req.file.filename}`;
    }

    await user.save();

    const updatedUser = await User.findById(req.user._id)
      .select("-password");

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("UPDATE PROFILE ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET USER BY ID
export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE USER BY ID - ADMIN
export const updateUser = async (req, res) => {
  try {
    const {
      fullName,
      phone,
      role,
      specialty,
      dateOfBirth,
    } = req.body;

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (fullName !== undefined) {
      user.fullName = fullName;
    }

    if (phone !== undefined) {
      const existingPhone = await User.findOne({
        phone,
        _id: { $ne: user._id },
      });

      if (existingPhone) {
        return res.status(400).json({
          success: false,
          message: "Phone number already in use",
        });
      }

      user.phone = phone;
    }

    if (role !== undefined) {
      user.role = role;
    }

    if (specialty !== undefined) {
      user.specialty = specialty;
    }

    if (req.file) {
      user.avatar = `/uploads/${req.file.filename}`;
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "User updated successfully",
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        specialty: user.specialty,
        avatar: user.avatar,
        dateOfBirth: user.dateOfBirth,

      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// DELETE USER - ADMIN
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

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


// BLOCK USER - ADMIN
export const blockUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.isBlocked = true;

    await user.save();

    res.status(200).json({
      success: true,
      message: "User blocked successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UNBLOCK USER - ADMIN
export const unblockUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.isBlocked = false;

    await user.save();

    res.status(200).json({
      success: true,
      message: "User unblocked successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};