import jwt from "jsonwebtoken";
import User from "../models/User.js";
import bcrypt from "bcrypt";
import Doctor from "../models/Doctor.js";
import crypto from "crypto";
import { sendEmail } from "../utils/sendEmail.js";
import { io } from "../socket/socket.js";
import {
  generateRandomToken,
  hashToken,
} from "../utils/generateToken.js";


const EMAIL_VERIFICATION_TTL_MS = 10 * 60 * 1000;
const ALLOWED_REGISTER_ROLES = new Set(["patient", "doctor"]);

const generate6DigitOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const sendVerificationOtpEmail = async ({ email, fullName, otp }) => {
  await sendEmail({
    to: email,
    subject: "MedCare Email Verification",
    html: `<div style="font-family:Arial,Helvetica,sans-serif; max-width:600px; margin:auto; padding:20px;">
            <h2 style="color:#0d9488;">Verify Your MedCare Account</h2>
            <p>Hello ${escapeHtml(fullName)},</p>
            <p>Use the following 6-digit code to verify your email address:</p>
            <p style="font-size:24px; font-weight:bold; letter-spacing:2px; color:#0f766e;">${otp}</p>
            <p>This code expires in 10 minutes.</p>
            <p>If you did not request this, you can safely ignore this email.</p>
          </div>`,
  });
};

const syncDoctorProfile = async (userId, role, specialty) => {
  if (role === "doctor") {
    await Doctor.findOneAndUpdate(
      { user: userId },
      { user: userId, specialty },
      { upsert: true, new: true, runValidators: true }
    );
    return;
  }
  await Doctor.deleteOne({ user: userId });
};

// Register user
export const register = async (req, res) => {
  let createdNewUser = false;
  let targetUser = null;

  try {
    const rawFullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
    const normalizedEmail =
      typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const normalizedPhone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
    const normalizedRole =
      typeof req.body.role === "string" && req.body.role.trim()
        ? req.body.role.toLowerCase().trim()
        : "patient";
    const normalizedSpecialty =
      typeof req.body.specialty === "string" ? req.body.specialty.trim() : "";

    if (!rawFullName || !normalizedEmail || !password || !normalizedPhone) {
      return res.status(400).json({
        message: "Full name, email, password, and phone number are required.",
      });
    }

    if (!normalizedEmail.includes("@")) {
      return res.status(400).json({ message: "Please provide a valid email address." });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters.",
      });
    }

    if (!ALLOWED_REGISTER_ROLES.has(normalizedRole)) {
      return res.status(400).json({ message: "Invalid account role selected." });
    }

    if (normalizedRole === "doctor" && !normalizedSpecialty) {
      return res.status(400).json({
        message: "Medical specialty is required for doctor accounts.",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser && existingUser.emailVerified) {
      return res.status(400).json({ message: "Email already exists." });
    }

    // Check whether another account already owns this phone number
    const phoneConflict = await User.findOne({
      phone: normalizedPhone,
      ...(existingUser ? { _id: { $ne: existingUser._id } } : {}),
    }).select("+emailVerificationExpires");

    if (phoneConflict) {
      const isExpiredUnverified =
        !phoneConflict.emailVerified &&
        (!phoneConflict.emailVerificationExpires ||
          new Date(phoneConflict.emailVerificationExpires) < new Date());

      if (isExpiredUnverified) {
        await Doctor.deleteOne({ user: phoneConflict._id });
        await User.deleteOne({ _id: phoneConflict._id });
      } else {
        return res.status(400).json({
          message: "Phone number is already registered.",
        });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = generate6DigitOtp();
    const hashedOtp = hashToken(otp);
    const verificationExpires = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    const avatarPath = req.file ? `/uploads/${req.file.filename}` : undefined;

    if (existingUser && !existingUser.emailVerified) {
      existingUser.fullName = rawFullName;
      existingUser.password = hashedPassword;
      existingUser.phone = normalizedPhone;
      existingUser.role = normalizedRole;
      existingUser.specialty = normalizedRole === "doctor" ? normalizedSpecialty : "";
      if (avatarPath) existingUser.avatar = avatarPath;
      existingUser.emailVerificationToken = hashedOtp;
      existingUser.emailVerificationExpires = verificationExpires;

      targetUser = await existingUser.save();
    } else {
      targetUser = await User.create({
        fullName: rawFullName,
        email: normalizedEmail,
        password: hashedPassword,
        phone: normalizedPhone,
        role: normalizedRole,
        specialty: normalizedRole === "doctor" ? normalizedSpecialty : "",
        avatar: avatarPath || "",
        emailVerificationToken: hashedOtp,
        emailVerificationExpires: verificationExpires,
      });
      createdNewUser = true;
    }

    await syncDoctorProfile(targetUser._id, normalizedRole, normalizedSpecialty);

    try {
      await sendVerificationOtpEmail({
        email: targetUser.email,
        fullName: targetUser.fullName,
        otp,
      });
    } catch (emailErr) {
      // Roll back newly created accounts when verification email cannot be delivered
      if (createdNewUser && targetUser?._id) {
        await Doctor.deleteOne({ user: targetUser._id }).catch(() => {});
        await User.deleteOne({ _id: targetUser._id }).catch(() => {});
      }

      return res.status(503).json({
        success: false,
        message:
          emailErr?.message ||
          "Unable to send verification email. Please try again later.",
      });
    }

    const userResponse = targetUser.toObject();
    delete userResponse.password;
    delete userResponse.emailVerificationToken;
    delete userResponse.emailVerificationExpires;

    return res.status(201).json({
      success: true,
      message: "User registered successfully. Verification code sent to email.",
      user: userResponse,
    });
  } catch (error) {
    if (createdNewUser && targetUser?._id) {
      await Doctor.deleteOne({ user: targetUser._id }).catch(() => {});
      await User.deleteOne({ _id: targetUser._id }).catch(() => {});
    }

    if (error?.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0] || "account";
      const label =
        duplicateField === "email"
          ? "Email already exists."
          : duplicateField === "phone"
          ? "Phone number is already registered."
          : "Account already exists.";
      return res.status(400).json({ message: label });
    }

    if (error?.name === "ValidationError") {
      const firstMsg =
        Object.values(error.errors || {})[0]?.message || error.message;
      return res.status(400).json({ message: firstMsg });
    }

    return res.status(500).json({ message: error.message });
  }
};

// Helper: Issue active device session, JWT token, cookie & mark as latest device for video calls
const issueActiveSession = async (user, { deviceId, deviceInfo }, res) => {
  const previousSessionId = user.activeSessionId;
  const sessionId = crypto.randomBytes(16).toString("hex");
  const effectiveDeviceId = deviceId || sessionId;

  user.activeSessionId = sessionId;
  user.activeDeviceId = effectiveDeviceId;
  user.activeDeviceInfo = deviceInfo || "Unknown Device";
  user.lastLoginAt = new Date();

  await user.save({ validateBeforeSave: false });

  const token = jwt.sign(
    { id: user._id, sessionId, deviceId: effectiveDeviceId },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  // Notify previous device session that a newer device is now primary for incoming video calls
  if (io && previousSessionId && previousSessionId !== sessionId) {
    io.to(`session:${previousSessionId}`).emit("session:superseded", {
      newDeviceInfo: user.activeDeviceInfo,
      timestamp: new Date().toISOString(),
    });
  }

  const userObj = user.toObject();
  delete userObj.password;

  res.cookie("token", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return res.status(200).json({
    success: true,
    message: "Login successful",
    token,
    sessionId,
    user: userObj,
  });
};

// Login user (issues active session; incoming video calls route to latest signed-in device)
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const deviceId = req.body.deviceId || req.headers["x-device-id"] || "";
    const deviceInfo =
      req.body.deviceInfo || req.headers["user-agent"] || "Unknown Device";

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Find user with password
    const user = await User.findOne({ email: normalizedEmail }).select("+password");
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        message: "Your account has been suspended. Please contact support.",
      });
    }

    // Match password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid password" });
    }

    // Ensure email is verified before issuing a token
    if (!user.emailVerified) {
      return res
        .status(403)
        .json({ message: "Please verify your email before logging in" });
    }

    // Issue active device session (video calls route to latest signed-in device)
    return await issueActiveSession(user, { deviceId, deviceInfo }, res);
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ message: error.message });
  }
};


// logout user
export const logout = async (req, res) => {
  try {
    // Clear activeSessionId on DB if the logging-out device is currently the active device
    const token =
      req.cookies?.token || (req.headers?.authorization || "").split(" ")?.[1];
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);
        if (
          user &&
          (!decoded.sessionId || user.activeSessionId === decoded.sessionId)
        ) {
          user.activeSessionId = null;
          user.activeDeviceId = null;
          await user.save({ validateBeforeSave: false });
        }
      } catch (jwtErr) {
        // Token might already be expired — proceed with clearing cookies
      }
    }

    res.clearCookie("token", {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
    });
    res.clearCookie("token", { path: "/" });
    res.clearCookie("token");
    res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// used to refresh token to show user after refresh
export const getMe = async (req, res) => {
  try {
    const token =
      req.cookies?.token || (req.headers?.authorization || "").split(" ")?.[1];

    if (!token) {
      return res.status(401).json({
        message: "Not authenticated",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Backfill sessionId for legacy tokens logged in before multi-device session tracking
    let currentSessionId = decoded.sessionId || null;
    let refreshedToken = null;
    if (!currentSessionId && !user.activeSessionId) {
      const headerDeviceId = req.headers["x-device-id"] || "";
      currentSessionId = crypto.randomBytes(16).toString("hex");
      user.activeSessionId = currentSessionId;
      user.activeDeviceId = headerDeviceId || currentSessionId;
      user.activeDeviceInfo = req.headers["user-agent"] || "Unknown Device";
      await user.save({ validateBeforeSave: false });

      refreshedToken = jwt.sign(
        { id: user._id, sessionId: currentSessionId, deviceId: user.activeDeviceId },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );
      res.cookie("token", refreshedToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    }

    res.status(200).json({
      user,
      sessionId: currentSessionId,
      ...(refreshedToken ? { token: refreshedToken } : {}),
      isLatestDevice: Boolean(
        currentSessionId && user.activeSessionId === currentSessionId
      ),
    });
  } catch (error) {
    res.status(401).json({
      message: "Invalid or expired token",
    });
  }
};

// Helper to generate a 6-digit numeric OTP (defined above register)

// 1. FORGOT PASSWORD (Sends 6-digit OTP, expires in 5 minutes, rate limited 60s)
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return res.status(400).json({
        success: false,
        message: "A valid email address is required.",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({
      email: normalizedEmail,
    }).select(
      "+passwordResetOtp +passwordResetOtpExpires +passwordResetLastSentAt +passwordResetOtpAttempts"
    );

    // Security requirement: Never reveal whether an email exists through public API responses
    if (!user) {
      return res.status(200).json({
        success: true,
        message:
          "If an account exists with this email, a 6-digit verification code has been sent.",
      });
    }

    // Rate limiting: Require at least 60 seconds between resends
    const now = Date.now();
    if (user.passwordResetLastSentAt) {
      const timePassed = now - new Date(user.passwordResetLastSentAt).getTime();
      if (timePassed < 60 * 1000) {
        const remainingSeconds = Math.ceil((60 * 1000 - timePassed) / 1000);
        return res.status(429).json({
          success: false,
          message: `Please wait ${remainingSeconds} seconds before requesting a new code.`,
          retryAfterSeconds: remainingSeconds,
        });
      }
    }

    // Generate 6-digit OTP
    const otp = generate6DigitOtp();

    // Store hashed OTP and 5-minute expiry (Requirement 3 & 4)
    user.passwordResetOtp = hashToken(otp);
    user.passwordResetOtpExpires = new Date(now + 5 * 60 * 1000);
    user.passwordResetOtpAttempts = 0; // Reset attempts for new OTP
    user.passwordResetLastSentAt = new Date(now);
    user.passwordResetSessionToken = null;
    user.passwordResetSessionExpires = null;

    await user.save({ validateBeforeSave: false });

    // Send styled OTP Email
    try {
      await sendEmail({
        to: user.email,
        subject: "Your MedCare Password Reset Code",
        html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          <div style="background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%); padding: 32px 24px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.5px;">MedCare</h1>
            <p style="color: #ccfbf1; margin: 6px 0 0 0; font-size: 13px;">Clinical Healthcare Platform</p>
          </div>
          
          <div style="padding: 32px 24px; color: #334155;">
            <h2 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 600; color: #0f172a;">Password Reset Code</h2>
            <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #475569;">
              Hello <strong>${user.fullName}</strong>,
            </p>
            <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
              We received a request to reset the password for your MedCare account. Use the 6-digit verification code below:
            </p>
            
            <div style="background-color: #f0fdfa; border: 2px dashed #0d9488; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0;">
              <span style="font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #0f766e; display: inline-block;">
                ${otp}
              </span>
              <p style="margin: 10px 0 0 0; font-size: 12px; font-weight: 600; color: #0d9488; text-transform: uppercase; letter-spacing: 0.5px;">
                Valid for 5 minutes only
              </p>
            </div>
            
            <div style="background-color: #fff1f2; border-left: 4px solid #f43f5e; padding: 12px 16px; border-radius: 6px; margin: 24px 0;">
              <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #9f1239;">
                <strong>Security Notice:</strong> Never share this code with anyone. You have a maximum of 5 attempts before this code is invalidated.
              </p>
            </div>
            
            <p style="margin: 20px 0 0 0; font-size: 13px; color: #64748b; line-height: 1.5;">
              If you didn't request a password reset, you can safely ignore this email.
            </p>
          </div>
          
          <div style="background-color: #f8fafc; padding: 20px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
            © ${new Date().getFullYear()} MedCare Healthcare Platform. All rights reserved.
          </div>
        </div>
      `,
      });
    } catch (emailErr) {
      console.error("❌ Email service failure:", emailErr);
      // Do not lock out retries when the email provider fails to send
      user.passwordResetLastSentAt = null;
      await user.save({ validateBeforeSave: false }).catch(() => {});
      return res.status(503).json({
        success: false,
        message:
          emailErr?.message ||
          "Failed to send email. Please check server email credentials.",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "If an account exists with this email, a 6-digit verification code has been sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(500).json({
      success: false,
      message: error?.message || "An error occurred while sending the verification code.",
    });
  }
};

// 2. VERIFY RESET OTP (Max 5 attempts, returns resetSessionToken)
export const verifyResetOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Email and 6-digit verification code are required.",
      });
    }

    const cleanOtp = String(otp).trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({
        success: false,
        message: "Verification code must be exactly 6 digits.",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({
      email: normalizedEmail,
    }).select(
      "+passwordResetOtp +passwordResetOtpExpires +passwordResetOtpAttempts"
    );

    // Generic error so user existence is not leaked
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code.",
      });
    }

    // Check expiration (Requirement 4)
    if (
      !user.passwordResetOtp ||
      !user.passwordResetOtpExpires ||
      new Date(user.passwordResetOtpExpires) < new Date()
    ) {
      user.passwordResetOtp = null;
      user.passwordResetOtpExpires = null;
      await user.save({ validateBeforeSave: false });

      return res.status(400).json({
        success: false,
        message: "Verification code has expired. Please request a new code.",
      });
    }

    // Check maximum attempts (Requirement 5: Maximum 5 attempts)
    if ((user.passwordResetOtpAttempts || 0) >= 5) {
      user.passwordResetOtp = null;
      user.passwordResetOtpExpires = null;
      user.passwordResetOtpAttempts = 0;
      await user.save({ validateBeforeSave: false });

      return res.status(429).json({
        success: false,
        message:
          "Maximum verification attempts exceeded. Please request a new code.",
        remainingAttempts: 0,
      });
    }

    // Check OTP hash
    const inputHash = hashToken(cleanOtp);
    if (inputHash !== user.passwordResetOtp) {
      user.passwordResetOtpAttempts = (user.passwordResetOtpAttempts || 0) + 1;
      const remaining = 5 - user.passwordResetOtpAttempts;

      if (remaining <= 0) {
        user.passwordResetOtp = null;
        user.passwordResetOtpExpires = null;
        user.passwordResetOtpAttempts = 0;
        await user.save({ validateBeforeSave: false });

        return res.status(429).json({
          success: false,
          message:
            "Maximum verification attempts exceeded. Please request a new code.",
          remainingAttempts: 0,
        });
      }

      await user.save({ validateBeforeSave: false });
      return res.status(400).json({
        success: false,
        message: `Invalid verification code. You have ${remaining} attempt${
          remaining === 1 ? "" : "s"
        } remaining.`,
        remainingAttempts: remaining,
      });
    }

    // OTP Verified! Generate secure session token for password reset
    const resetSessionToken = generateRandomToken();
    user.passwordResetSessionToken = hashToken(resetSessionToken);
    user.passwordResetSessionExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes to set new password

    // Invalidate the OTP immediately (Requirement 9)
    user.passwordResetOtp = null;
    user.passwordResetOtpExpires = null;
    user.passwordResetOtpAttempts = 0;

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      success: true,
      message: "Verification code confirmed successfully.",
      resetSessionToken,
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify code. Please try again.",
    });
  }
};

// 3. RESEND RESET OTP (Requirement 6: Resend OTP with rate limiting)
export const resendResetOtp = async (req, res) => {
  return forgotPassword(req, res);
};

// 4. RESET PASSWORD (Requirements 7, 8, 9, 10)
export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params; // legacy token support
    const {
      email,
      resetSessionToken,
      newPassword,
      password,
      confirmPassword,
    } = req.body;

    const chosenPassword = newPassword || password;

    if (!chosenPassword) {
      return res.status(400).json({
        success: false,
        message: "New password is required.",
      });
    }

    if (chosenPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    if (confirmPassword && chosenPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match.",
      });
    }

    let user = null;

    // Flow A: Verified OTP session token
    const activeToken = resetSessionToken || token;
    if (activeToken && email) {
      const normalizedEmail = email.toLowerCase().trim();
      const hashedSession = hashToken(activeToken);

      user = await User.findOne({
        email: normalizedEmail,
        passwordResetSessionToken: hashedSession,
        passwordResetSessionExpires: { $gt: new Date() },
      }).select("+password");
    }

    // Flow B: Legacy passwordResetToken
    if (!user && token) {
      const hashedToken = hashToken(token);
      user = await User.findOne({
        passwordResetToken: hashedToken,
        passwordResetExpires: { $gt: new Date() },
      }).select("+password");
    }

    if (!user) {
      return res.status(400).json({
        success: false,
        message:
          "Reset session has expired or is invalid. Please request a new verification code.",
      });
    }

    // Requirement 8: Hash new password using existing bcrypt implementation
    const hashedPassword = await bcrypt.hash(chosenPassword, 10);
    user.password = hashedPassword;

    // Requirement 9: Invalidate OTP and reset session tokens
    user.passwordResetSessionToken = null;
    user.passwordResetSessionExpires = null;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.passwordResetOtp = null;
    user.passwordResetOtpExpires = null;
    user.passwordResetOtpAttempts = 0;

    await user.save();

    // Requirement 10: Send password reset confirmation email
    try {
      await sendEmail({
        to: user.email,
        subject: "Your MedCare Password Has Been Changed",
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
            <div style="background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%); padding: 32px 24px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.5px;">MedCare</h1>
              <p style="color: #ccfbf1; margin: 6px 0 0 0; font-size: 13px;">Clinical Healthcare Platform</p>
            </div>
            
            <div style="padding: 32px 24px; color: #334155;">
              <div style="text-align: center; margin-bottom: 20px;">
                <div style="display: inline-block; width: 56px; height: 56px; line-height: 56px; border-radius: 50%; background-color: #dcfce7; color: #16a34a; font-size: 28px; font-weight: bold;">
                  ✓
                </div>
              </div>
              
              <h2 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 600; text-align: center; color: #0f172a;">Password Changed Successfully</h2>
              
              <p style="margin: 16px 0 16px 0; font-size: 15px; line-height: 1.6; color: #475569;">
                Hello <strong>${user.fullName}</strong>,
              </p>
              
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
                This email confirms that the password for your MedCare account (<strong>${user.email}</strong>) was successfully reset on <strong>${new Date().toUTCString()}</strong>.
              </p>
              
              <div style="background-color: #fff1f2; border-left: 4px solid #f43f5e; padding: 14px 16px; border-radius: 6px; margin: 24px 0;">
                <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #9f1239;">
                  <strong>Didn't make this change?</strong><br />
                  If you did not reset your password, please contact our support team immediately at <a href="mailto:medcare6262@gmail.com" style="color: #9f1239; font-weight: bold;">medcare6262@gmail.com</a> to secure your account.
                </p>
              </div>
              
              <p style="margin: 20px 0 0 0; font-size: 13px; color: #64748b;">
                You can now log in securely with your new password.
              </p>
            </div>
            
            <div style="background-color: #f8fafc; padding: 20px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
              © ${new Date().getFullYear()} MedCare Healthcare Platform. All rights reserved.
            </div>
          </div>
        `,
      });
    } catch (emailErr) {
      console.error(
        "Failed to send password reset confirmation email:",
        emailErr
      );
    }

    return res.status(200).json({
      success: true,
      message:
        "Password has been reset successfully. You can now log in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while resetting your password.",
    });
  }
};

// Resend email verification OTP (rate limited: 60s)
export const resendVerificationOtp = async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    if (!rawEmail || typeof rawEmail !== "string" || !rawEmail.includes("@")) {
      return res.status(400).json({
        success: false,
        message: "A valid email address is required.",
      });
    }

    const normalizedEmail = rawEmail.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+emailVerificationExpires"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No account found with this email.",
      });
    }

    if (user.emailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified. You can sign in now.",
      });
    }

    if (user.emailVerificationExpires) {
      const lastSentAt =
        new Date(user.emailVerificationExpires).getTime() -
        EMAIL_VERIFICATION_TTL_MS;
      const elapsed = Date.now() - lastSentAt;
      if (elapsed >= 0 && elapsed < 60 * 1000) {
        const retryAfterSeconds = Math.ceil((60 * 1000 - elapsed) / 1000);
        return res.status(429).json({
          success: false,
          retryAfterSeconds,
          message: `Please wait ${retryAfterSeconds} seconds before requesting a new code.`,
        });
      }
    }

    const otp = generate6DigitOtp();
    user.emailVerificationToken = hashToken(otp);
    user.emailVerificationExpires = new Date(
      Date.now() + EMAIL_VERIFICATION_TTL_MS
    );
    await user.save({ validateBeforeSave: false });

    await sendVerificationOtpEmail({
      email: user.email,
      fullName: user.fullName,
      otp,
    });

    return res.status(200).json({
      success: true,
      message: "A new 6-digit verification code has been sent to your email.",
    });
  } catch (error) {
    console.error("Resend verification OTP error:", error);
    return res.status(503).json({
      success: false,
      message:
        error?.message || "Failed to resend verification code. Please try again.",
    });
  }
};

// email verify
export const verifyEmail = async (req, res) => {
  try {
    const rawToken = req.params?.token || req.body?.otp || req.body?.token;
    const rawEmail = req.query?.email || req.body?.email;

    if (!rawToken || typeof rawToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "Verification token is required.",
      });
    }

    const cleanToken = rawToken.trim();
    const hashedToken = hashToken(cleanToken);

    const query = {
      emailVerificationToken: hashedToken,
      emailVerificationExpires: {
        $gt: new Date(),
      },
    };
    if (rawEmail && typeof rawEmail === "string" && rawEmail.trim()) {
      query.email = rawEmail.toLowerCase().trim();
    }

    const user = await User.findOne(query);

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Verification token is invalid or expired.",
      });
    }

    user.emailVerified = true;

    // Token can no longer be reused
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Email verified successfully.",
    });
  } catch (error) {
    console.error("Verify email error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong.",
    });
  }
};