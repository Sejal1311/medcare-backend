import Review from "../models/Review.js";
import Appointment from "../models/Appointment.js";


// CREATE REVIEW
export const createReview = async (req, res) => {
  try {
    const {
      appointment,
      rating,
      comment,
    } = req.body;

    const appointmentData =
      await Appointment.findById(appointment);

    if (!appointmentData) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // Only appointment patient can review
    if (
      appointmentData.patient.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only review your own appointment",
      });
    }

    // Appointment must be completed
    if (appointmentData.status !== "completed") {
      return res.status(400).json({
        success: false,
        message: "You can review only after appointment is completed",
      });
    }

    // Prevent duplicate review
    const existingReview = await Review.findOne({
      appointment,
    });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: "You have already reviewed this appointment",
      });
    }

    // Validate rating
    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5",
      });
    }

    const review = await Review.create({
      patient: req.user._id,
      doctor: appointmentData.doctor,
      appointment,
      rating,
      comment,
    });

    res.status(201).json({
      success: true,
      message: "Review submitted successfully",
      review,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET DOCTOR REVIEWS
export const getDoctorReviews = async (req, res) => {
  try {
    const reviews = await Review.find({
      doctor: req.params.doctorId,
    })
      .populate(
        "patient",
        "fullName avatar"
      )
      .sort({ createdAt: -1 });

    const totalReviews = reviews.length;

    const averageRating =
      totalReviews > 0
        ? (
            reviews.reduce(
              (sum, review) => sum + review.rating,
              0
            ) / totalReviews
          ).toFixed(1)
        : 0;

    res.status(200).json({
      success: true,
      totalReviews,
      averageRating: Number(averageRating),
      reviews,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET MY REVIEWS
export const getMyReviews = async (req, res) => {
  try {
    const reviews = await Review.find({
      patient: req.user._id,
    })
      .populate(
        "doctor",
        "fullName specialty avatar"
      )
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: reviews.length,
      reviews,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// UPDATE REVIEW
export const updateReview = async (req, res) => {
  try {
    const review =
      await Review.findById(req.params.id);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found",
      });
    }

    if (
      review.patient.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own review",
      });
    }

    const {
      rating,
      comment,
    } = req.body;

    if (rating !== undefined) {
      if (rating < 1 || rating > 5) {
        return res.status(400).json({
          success: false,
          message: "Rating must be between 1 and 5",
        });
      }

      review.rating = rating;
    }

    if (comment !== undefined) {
      review.comment = comment;
    }

    await review.save();

    res.status(200).json({
      success: true,
      message: "Review updated successfully",
      review,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// DELETE REVIEW
export const deleteReview = async (req, res) => {
  try {
    const review =
      await Review.findById(req.params.id);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found",
      });
    }

    if (
      req.user.role !== "admin" &&
      review.patient.toString() !==
        req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    await review.deleteOne();

    res.status(200).json({
      success: true,
      message: "Review deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};