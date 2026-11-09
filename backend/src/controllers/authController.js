import bcrypt from "bcrypt";
import crypto from "crypto";
import User from "../models/User.js";
import PasswordReset from "../models/PasswordReset.js";
import { createToken } from "../utils/jwt.js";
import { sendPasswordOtp } from "../services/emailService.js";
import { getCollegeIdRole } from "../../../shared/collegeIdConfig.mjs";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  collegeId: user.collegeId,
  role: user.role,
});

export async function register(req, res) {
  const { name, email, collegeId, password, confirmPassword, role: accountType } = req.body;
  if (!name || !email || !password || !confirmPassword || !accountType)
    return res
      .status(400)
      .json({ message: "All required fields must be provided." });
  if (!emailPattern.test(email))
    return res.status(400).json({ message: "Invalid email." });
  if (password !== confirmPassword)
    return res.status(400).json({ message: "Passwords do not match." });
  if (!["PUBLIC", "COLLEGE"].includes(accountType))
    return res.status(400).json({ message: "Invalid account type." });
  const assignedRole = accountType === "PUBLIC" ? "PUBLIC" : getCollegeIdRole(collegeId);
  if (!assignedRole) return res.status(400).json({ message: "Enter a valid 8-digit College ID with a recognized prefix." });
  const normalizedEmail = email.toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail }))
    return res.status(409).json({ message: "Email already registered." });
  if (
    collegeId &&
    (await User.exists({ collegeId: collegeId.toUpperCase().trim() }))
  )
    return res.status(409).json({ message: "College ID already registered." });
  const user = await User.create({
    name,
    email: normalizedEmail,
    collegeId: accountType === "COLLEGE" ? collegeId.trim() : undefined,
    password: await bcrypt.hash(password, 12),
    role: assignedRole,
  });
  return res
    .status(201)
    .json({ message: "Registration successful.", user: publicResponse(user) });
}

export async function login(req, res) {
  const { identifier, password, loginType } = req.body;
  const isIdLogin = loginType === "COLLEGE_ID";
  const value = isIdLogin ? identifier?.toUpperCase().trim() : identifier?.toLowerCase().trim();
  const lookup = isIdLogin ? { collegeId: value } : { email: value };
  let user;
  try {
    user = await User.findOne(lookup).select("+password");
  } catch (error) {
    console.error("[auth.login] database issue while looking up account:", error.message);
    return res.status(500).json({ message: "Login is temporarily unavailable." });
  }
  if (!user) {
    console.warn(`[auth.login] user not found (${isIdLogin ? "College ID" : "email"} login).`);
    return res.status(401).json({ message: "Invalid login credentials." });
  }
  let passwordMatches = false;
  try {
    passwordMatches = await bcrypt.compare(password || "", user.password);
  } catch (error) {
    console.error("[auth.login] password comparison failed:", error.message);
    return res.status(500).json({ message: "Login is temporarily unavailable." });
  }
  if (!passwordMatches) {
    console.warn(`[auth.login] password mismatch for account (${isIdLogin ? "College ID" : "email"} login).`);
    return res.status(401).json({ message: "Invalid login credentials." });
  }
  if (!user.role) {
    console.error("[auth.login] role issue: account has no role.");
    return res.status(403).json({ message: "Account role is not configured." });
  }
  if (isIdLogin && value === "51240290" && user.role !== "admin") {
    console.error(`[auth.login] role issue: Admin College ID matched, but stored role is ${JSON.stringify(user.role)}.`);
  }
  if (user.disabled || (user.accountStatus && user.accountStatus !== "active")) return res.status(403).json({ message: "This account is deactivated. Contact an administrator for help." });
  return res.json({
    message: "Login successful.",
    token: createToken(user),
    user: publicResponse(user),
  });
}

export async function getCurrentUser(req, res) {
  const user = await User.findById(req.user.userId);
  if (!user) return res.status(404).json({ message: "User not found." });
  return res.json(publicResponse(user));
}

export async function forgotPassword(req, res) {
  const email = req.body.email?.toLowerCase().trim();
  const generic = {
    message: "If an account exists for that email, an OTP has been sent.",
  };
  if (!emailPattern.test(email || ""))
    return res.status(400).json({ message: "Enter a valid email." });
  if (!(await User.exists({ email }))) return res.json(generic);
  const otp = crypto.randomInt(100000, 1000000).toString();
  await PasswordReset.deleteMany({ email });
  await PasswordReset.create({
    email,
    otpHash: await bcrypt.hash(otp, 10),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  await sendPasswordOtp(email, otp);
  return res.json(generic);
}

export async function verifyOtp(req, res) {
  const email = req.body.email?.toLowerCase().trim();
  const record = await PasswordReset.findOne({ email });
  if (!record || record.expiresAt < new Date() || record.attempts >= 5)
    return res.status(400).json({ message: "Invalid or expired OTP." });
  record.attempts += 1;
  if (!(await bcrypt.compare(req.body.otp || "", record.otpHash))) {
    await record.save();
    return res.status(400).json({ message: "Invalid or expired OTP." });
  }
  record.verifiedAt = new Date();
  record.resetTokenHash = crypto.randomBytes(32).toString("hex");
  await record.save();
  return res.json({
    message: "OTP verified.",
    resetToken: record.resetTokenHash,
  });
}

export async function resetPassword(req, res) {
  const email = req.body.email?.toLowerCase().trim();
  const record = await PasswordReset.findOne({
    email,
    resetTokenHash: req.body.resetToken,
  });
  if (!record || !record.verifiedAt || record.expiresAt < new Date())
    return res.status(400).json({ message: "Password reset session expired." });
  if (
    !req.body.newPassword ||
    req.body.newPassword !== req.body.confirmPassword
  )
    return res.status(400).json({ message: "Passwords do not match." });
  const user = await User.findOne({ email });
  if (!user) return res.status(400).json({ message: "Password reset failed." });
  user.password = await bcrypt.hash(req.body.newPassword, 12);
  await user.save();
  await PasswordReset.deleteOne({ _id: record._id });
  return res.json({ message: "Password reset successful." });
}
