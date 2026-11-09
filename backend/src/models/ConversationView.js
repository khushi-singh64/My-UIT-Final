import mongoose from "mongoose";

const conversationViewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  peer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  clearedAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

conversationViewSchema.index({ user: 1, peer: 1 }, { unique: true });
export default mongoose.model("ConversationView", conversationViewSchema);
