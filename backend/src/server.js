import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import authRoutes from "./routes/authRoutes.js";
import profileRoutes from "./profile/profileRoutes.js";
import eventRoutes from "./posts/postRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import User from "./models/User.js";
import subjectRoutes from "./subjects/subjectRoutes.js";
import Subject from "./subjects/Subject.js";
import clubRoutes from "./clubs/clubRoutes.js";
import facultyRoutes from "./faculty/facultyRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import Notification from "./models/Notification.js";
import ConversationView from "./models/ConversationView.js";
import Message from "./models/Message.js";
import { uploadsDirectory } from "./config/uploads.js";

if (!process.env.JWT_SECRET || !process.env.MONGODB_URI)
  throw new Error("MONGODB_URI and JWT_SECRET are required.");
const app = express();
app.set("trust proxy", 1);
const allowedClientOrigins = (process.env.CLIENT_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:5173"))
  .split(",").map((origin) => origin.trim()).filter(Boolean);
if (process.env.NODE_ENV === "production" && !allowedClientOrigins.length) throw new Error("CLIENT_URL must contain the deployed frontend origin in production.");
app.use(cors({ origin: (origin, callback) => {
  if (!origin || allowedClientOrigins.includes(origin)) return callback(null, true);
  return callback(new Error("Origin is not allowed by CORS."));
} }));
app.use(express.json({ limit: "100mb" }));
app.use("/uploads", express.static(uploadsDirectory, { immutable: true, maxAge: "1y" }));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/subjects", subjectRoutes);
app.use("/api/clubs", clubRoutes);
app.use("/api/faculty", facultyRoutes);
app.use((error, req, res, _next) => {
  console.error(`[api] ${req.method} ${req.path} failed:`, error.message);
  if (error?.type === "entity.too.large")
    return res.status(413).json({ message: "Upload request is too large. Reduce file sizes and try again." });
  return res.status(500).json({ message: "Server error." });
});

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    await User.updateMany({ role: "ADMIN" }, { $set: { role: "admin" } });
    await Subject.syncIndexes();
    await Subject.updateMany({ year: { $exists: true } }, { $unset: { year: "" } });
    await Notification.init();
    await ConversationView.init();
    await Message.init();
    app.listen(process.env.PORT || 5000, () =>
      console.log(`API running on port ${process.env.PORT || 5000}`),
    );
  })
  .catch((error) => {
    console.error("Database connection failed:", error.message);
    process.exit(1);
  });
