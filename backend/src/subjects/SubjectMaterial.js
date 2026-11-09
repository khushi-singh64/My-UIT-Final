import mongoose from "mongoose";

const materialSchema = new mongoose.Schema({
  subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
  category: { type: String, enum: ["Notes", "PYQ"], required: true },
  fileName: { type: String, required: true, maxlength: 180 },
  fileUrl: { type: String, required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

export default mongoose.model("SubjectMaterial", materialSchema);
