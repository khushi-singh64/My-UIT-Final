import mongoose from "mongoose";
import { ANNOUNCEMENTS_CATEGORY } from "../announcements/category.js";
import { CLUBS_SOCIETIES_CATEGORY } from "../clubs-societies/category.js";

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, enum: ["Event", "Classroom", ANNOUNCEMENTS_CATEGORY, "Competition", "Placement", "Campus", "Classrooms & Labs", CLUBS_SOCIETIES_CATEGORY], index: true },
    // Read legacy post records that stored their category in `type`.
    type: { type: String },
    date: { type: String, default: "", match: /^(?:\d{4}-\d{2}-\d{2})?$/ },
    time: { type: String, default: "", match: /^(?:\d{2}:\d{2})?$/ },
    venue: { type: String, trim: true, maxlength: 200, default: "" },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    media: [{
      url: { type: String, required: true },
      type: { type: String, enum: ["image", "video"], required: true },
      thumbnailUrl: { type: String, default: "" },
    }],
    // Kept to read Events created before the media gallery was added.
    image: { type: String, default: "" },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    comments: [{
      author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      text: { type: String, required: true, trim: true, maxlength: 1000 },
      createdAt: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true },
);

eventSchema.index({ creator: 1, createdAt: -1 });

export default mongoose.model("Event", eventSchema);
