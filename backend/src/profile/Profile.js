import mongoose from "mongoose";

const profileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    bio: { type: String, trim: true, maxlength: 500, default: "" },
    program: { type: String, trim: true, maxlength: 120, default: "" },
    semester: { type: String, trim: true, maxlength: 60, default: "" },
    academicDetails: { type: String, trim: true, maxlength: 500, default: "" },
    interests: [{ type: String, trim: true, maxlength: 50 }],
    photoUrl: { type: String, default: "" },
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // Future content services add and remove IDs here as content changes.
    posts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Content" }],
  },
  { timestamps: true },
);

export default mongoose.model("Profile", profileSchema);
