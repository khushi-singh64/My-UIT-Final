import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    collegeId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["PUBLIC", "STUDENT", "ADMIN", "TEACHER", "admin", "teacher", "student"],
      required: true,
    },
    roleBeforeAdmin: { type: String, enum: ["PUBLIC", "STUDENT", "TEACHER", "public", "student", "teacher"], select: false },
    disabled: { type: Boolean, default: false },
    accountStatus: { type: String, enum: ["active", "suspended", "deleted"], default: "active", index: true },
    tokenVersion: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    restoredAt: { type: Date, default: null },
    restoredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    accountStatusHistory: [{
      action: { type: String, enum: ["deleted", "restored", "suspended", "unsuspended"], required: true },
      admin: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      at: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
