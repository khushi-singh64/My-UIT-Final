import mongoose from "mongoose";

const communitySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 500, default: "" },
  coverUrl: { type: String, default: "" },
  coverPosition: {
    x: { type: Number, min: 0, max: 100, default: 50 },
    y: { type: Number, min: 0, max: 100, default: 50 },
    zoom: { type: Number, min: 1, max: 2.5, default: 1 },
  },
  deletedAt: { type: Date, default: null, index: true },
  coverPhoto: { type: String, default: "", select: false },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  admins: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  chatMode: { type: String, enum: ["announcement", "group"], default: "group" },
}, { timestamps: true });

communitySchema.index({ members:  1 });
export default mongoose.model("ClubCommunity", communitySchema);
