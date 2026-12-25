import mongoose from "mongoose";

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    console.error("MongoDB connection error: MONGO_URI is missing in .env");
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);

    const serverErrors = error.reason?.servers
      ? Array.from(error.reason.servers.values())
          .map((server) => server.error?.message)
          .filter(Boolean)
      : [];

    if (
      serverErrors.some(
        (msg) =>
          msg.includes("SSL alert number 80") ||
          msg.includes("tlsv1 alert internal error")
      )
    ) {
      console.error(
        "Cause: MongoDB Atlas rejected the TLS handshake (SSL alert 80). " +
          "Add your current public IP in Atlas -> Security -> Network Access (or 0.0.0.0/0 for dev), " +
          "and verify the cluster is Active (not Paused)."
      );
    }

    process.exit(1);
  }
};

export default connectDB;
