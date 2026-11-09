import "dotenv/config";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import User from "../models/User.js";

const rawCollegeId = process.env.INITIAL_ADMIN_COLLEGE_ID;
const rawEmail = process.env.INITIAL_ADMIN_EMAIL;
const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;
const collegeId = rawCollegeId?.trim().toUpperCase();
const email = rawEmail?.trim().toLowerCase();

if (!process.env.MONGODB_URI || !collegeId || !email || !adminPassword) {
  throw new Error("MONGODB_URI, INITIAL_ADMIN_COLLEGE_ID, INITIAL_ADMIN_EMAIL, and INITIAL_ADMIN_PASSWORD must be set.");
}
if (adminPassword.length < 8) {
  throw new Error("INITIAL_ADMIN_PASSWORD must contain at least 8 characters.");
}

try {
  await mongoose.connect(process.env.MONGODB_URI);

  // College ID is the stable account key; update this user in place when it exists.
  const byCollegeId = await User.findOne({ collegeId });
  const byEmail = await User.findOne({ email });
  if (byCollegeId && byEmail && byCollegeId._id.toString() !== byEmail._id.toString()) {
    throw new Error("INITIAL_ADMIN_EMAIL already belongs to a different user; refusing to overwrite that account.");
  }

  const user = byCollegeId || byEmail || new User({ name: "Admin" });
  if (user.role?.toLowerCase() !== "admin") user.roleBeforeAdmin = user.role || "STUDENT";
  user.email = email;
  user.collegeId = collegeId;
  user.role = "admin";
  user.disabled = false;
  user.password = await bcrypt.hash(adminPassword, 12);
  await user.save();

  // Re-read through the same User model/collection used by the login endpoint.
  const storedUser = await User.findOne({ collegeId }).select("+password");
  if (!storedUser) throw new Error("Admin seed verification failed: College ID lookup returned no user.");
  const passwordMatches = await bcrypt.compare(adminPassword, storedUser.password);
  const checks = {
    sameUsersModel: storedUser.constructor.modelName === User.modelName,
    collegeIdExact: storedUser.collegeId === collegeId,
    emailExact: storedUser.email === email,
    roleExact: storedUser.role === "admin",
    passwordMatchesBcrypt: passwordMatches,
    enabled: !storedUser.disabled,
  };
  if (Object.values(checks).some((passed) => !passed)) {
    throw new Error(`Admin seed verification failed: ${JSON.stringify(checks)}`);
  }

  console.log(`Admin account saved and verified in ${User.collection.name}: ${JSON.stringify(checks)}.`);
} finally {
  await mongoose.disconnect();
}
