import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  forgotPassword,
  getCurrentUser,
  login,
  register,
  resetPassword,
  verifyOtp,
} from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
const sensitiveLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  message: { message: "Too many attempts. Try again later." },
});
router.post("/register", register);
router.post("/login", sensitiveLimit, login);
router.get("/me", authenticate, getCurrentUser);
router.post("/forgot-password", sensitiveLimit, forgotPassword);
router.post("/verify-otp", sensitiveLimit, verifyOtp);
router.post("/reset-password", sensitiveLimit, resetPassword);
export default router;
