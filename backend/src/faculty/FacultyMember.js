import mongoose from "mongoose";

export const ACADEMIC_YEARS = ["First Year", "Second Year", "Third Year", "Fourth Year"];

const facultyMemberSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  teachingArea: { type: String, required: true, trim: true, maxlength: 160 },
  experienceYears: { type: Number, required: true, min: 0, max: 80 },
  designation: { type: String, required: true, trim: true, maxlength: 120 },
  academicYears: { type: [{ type: String, enum: ACADEMIC_YEARS }], default: undefined },
  photoUrl: { type: String, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

export default mongoose.model("FacultyMember", facultyMemberSchema);
