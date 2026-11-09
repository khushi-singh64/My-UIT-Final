import mongoose from "mongoose";

const passwordResetSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, index: true },
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    attempts: { type: Number, default: 0 },
    verifiedAt: Date,
    resetTokenHash: String,
  },
  { timestamps: true },
);

export default mongoose.model("PasswordReset", passwordResetSchema);
