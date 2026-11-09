import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  community: { type: mongoose.Schema.Types.ObjectId, ref: "ClubCommunity", required: true, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, trim: true, maxlength: 2000, default: "" },
  attachment: { type: mongoose.Schema.Types.ObjectId, ref: "ClubAttachment", default: null },
}, { timestamps: true });

messageSchema.index({ community: 1, createdAt: 1 });
export default mongoose.model("ClubMessage", messageSchema);
