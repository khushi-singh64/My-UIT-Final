import mongoose from "mongoose";

const subjectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 32 },
  coverUrl: { type: String, default: "" },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  syllabus: { type: String, required: true, trim: true, maxlength: 10000 },
  branches: { type: [{ type: String, enum: ["CSE", "AI & ML", "Data Science"] }], required: true, validate: (value) => value.length > 0 },
  semester: { type: String, enum: ["Semester 1", "Semester 2", "Semester 3", "Semester 4", "Semester 5", "Semester 6", "Semester 7", "Semester 8"], required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

subjectSchema.index({ code: 1, semester: 1 });
export default mongoose.model("Subject", subjectSchema);
