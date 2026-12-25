import express from "express";
import dns from "dns";
import cors from "cors";
import cookieParser from "cookie-parser";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import http  from "http";
 import connectDB from "./config/db.js";

 import path from "path";
import { fileURLToPath } from "url";

import authRoute from "./routes/auth.route.js";
import doctorRoutes from "./routes/doctor.route.js";
import userRoutes from "./routes/user.route.js";
import specializationRoutes from "./routes/specialization.route.js";
import availabilityRoutes from "./routes/availability.route.js";
import appointmentRoutes from "./routes/appointment.route.js";
import consultationRoutes from "./routes/consultation.route.js";
import prescriptionRoutes from "./routes/prescription.route.js";
import reportRoutes from "./routes/report.route.js";
import medicalRecordRoutes from "./routes/medicalRecord.route.js";
import notificationRoutes from "./routes/notification.route.js";
import reviewRoutes from "./routes/review.route.js";
import faqRoutes from "./routes/faq.route.js";
import paymentRoutes from "./routes/payment.route.js";
import adminRoutes from "./routes/admin.route.js";
import initializeSocket from "./socket/socket.js";
import chatRoutes from "./routes/chat.route.js";
import subscriptionRoutes from "./routes/subscription.route.js";
import { getActiveEmailProvider } from "./utils/sendEmail.js";

dotenv.config({ override: true });
// Prefer IPv4 DNS results only on cloud platforms (e.g. Render) without outbound IPv6 routing.
// Locally on IPv6/NAT64 networks, keep Node's default "verbatim" order so Atlas NAT64 connections succeed.
if (process.env.RENDER === "true" || process.env.FORCE_IPV4 === "true") {
  dns.setDefaultResultOrder("ipv4first");
}

const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  "https://medcare-sand.vercel.app",
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use(bodyParser.json());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"))
);

const healthHandler = (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "medcare-backend",
    emailProvider: getActiveEmailProvider(),
  });
};
app.get("/", healthHandler);
app.get("/api/health", healthHandler);

app.use("/api/auth", authRoute);
app.use("/api/users", userRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/specializations", specializationRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/consultation", consultationRoutes);
app.use("/api/prescription", prescriptionRoutes);
app.use("/api/report", reportRoutes);
app.use("/api/medical-records", medicalRecordRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/faqs", faqRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/chat/", chatRoutes );
app.use("/api/subscription", subscriptionRoutes);

const PORT = process.env.PORT || 5000;

// HTTP server
const server = http.createServer(app);
initializeSocket(server);
 

const startServer = async () => {
  await connectDB();

  server.listen(PORT, () => {
    console.log(`MedCare server is running on port ${PORT}`);
  });
};

startServer();