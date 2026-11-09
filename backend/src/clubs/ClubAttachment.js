import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema({
  community: { type: mongoose.Schema.Types.ObjectId, ref: "ClubCommunity", required: true, index: true },
  filename: { type: String, required: true, maxlength: 180 },
  mimeType: { type: String, required: true, maxlength: 120 },
  data: { type: Buffer, required: true, select: false },
}, { timestamps: true });

export default mongoose.model("ClubAttachment", attachmentSchema);
