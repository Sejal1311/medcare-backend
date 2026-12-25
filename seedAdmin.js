import mongoose from "mongoose";
import bcrypt from "bcrypt";
import dotenv from "dotenv";
import User from "./models/User.js";

dotenv.config();

const seedAdmin = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/medcare";
    await mongoose.connect(mongoUri);
    console.log("Connected to MongoDB for admin seed...");

    const adminEmail = "admin@medcare.com";
    const existingAdmin = await User.findOne({ email: adminEmail });

    if (existingAdmin) {
      console.log(`Admin account (${adminEmail}) already exists.`);
      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash("admin123", 10);

    const adminUser = await User.create({
      fullName: "Super Admin",
      email: adminEmail,
      password: hashedPassword,
      phone: "+18005550199",
      role: "admin",
      isApproved: true,
      isActive: true,
      emailVerified: true,
    });

    console.log("Super Admin account created successfully!");
    console.log("Credentials:");
    console.log("   Email: admin@medcare.com");
    console.log("   Password: admin123");
    console.log("   Role: admin");

    process.exit(0);
  } catch (error) {
    console.error("Admin seed error:", error);
    process.exit(1);
  }
};

seedAdmin();
