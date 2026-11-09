import mongoose from "mongoose";

const facultySchema = new mongoose.Schema({
  photoUrl: { type: String, required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  department: { type: String, required: true, trim: true, maxlength: 120 },
  experience: { type: Number, required: true, min: 0, max: 80 },
  designation: { type: String, required: true, trim: true, maxlength: 120 },
  // Optional for compatibility with records created before year assignments existed.
  academicYears: { type: [{ type: String, enum: ["First Year", "Second Year", "Third Year", "Fourth Year"] }], default: undefined },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

export default mongoose.model("Faculty", facultySchema);
