import Specialization from "../models/Specialization.js";

// GET ALL SPECIALIZATIONS
export const getSpecializations = async (req, res) => {
  try {
    const specializations = await Specialization.find()
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: specializations.length,
      specializations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET SPECIALIZATION BY ID
export const getSpecializationById = async (req, res) => {
  try {
    const specialization = await Specialization.findById(
      req.params.id
    );

    if (!specialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    res.status(200).json({
      success: true,
      specialization,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// CREATE SPECIALIZATION
export const createSpecialization = async (req, res) => {
  try {
    const { name, description, icon } = req.body;

    const existingSpecialization =
      await Specialization.findOne({ name });

    if (existingSpecialization) {
      return res.status(400).json({
        success: false,
        message: "Specialization already exists",
      });
    }

    const specialization = await Specialization.create({
      name,
      description,
      icon: req.file
        ? `/uploads/${req.file.filename}`
        : icon,
    });

    res.status(201).json({
      success: true,
      message: "Specialization created successfully",
      specialization,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE SPECIALIZATION
export const updateSpecialization = async (req, res) => {
  try {
    const specialization =
      await Specialization.findById(req.params.id);

    if (!specialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    const { name, description } = req.body;

    if (name !== undefined) {
      const existing =
        await Specialization.findOne({
          name,
          _id: { $ne: req.params.id },
        });

      if (existing) {
        return res.status(400).json({
          success: false,
          message: "Specialization already exists",
        });
      }

      specialization.name = name;
    }

    if (description !== undefined) {
      specialization.description = description;
    }

    if (req.file) {
      specialization.icon =
        `/uploads/${req.file.filename}`;
    }

    await specialization.save();

    res.status(200).json({
      success: true,
      message: "Specialization updated successfully",
      specialization,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// DELETE SPECIALIZATION
export const deleteSpecialization = async (req, res) => {
  try {
    const specialization =
      await Specialization.findById(req.params.id);

    if (!specialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    await specialization.deleteOne();

    res.status(200).json({
      success: true,
      message: "Specialization deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};