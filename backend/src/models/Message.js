import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    clientMessageId: { type: String, maxlength: 80, default: undefined },
    sharedPost: { type: mongoose.Schema.Types.ObjectId, ref: "Event", default: null },
  },
  { timestamps: true },
);

messageSchema.index({ sender: 1, recipient: 1, createdAt: 1 });
messageSchema.index({ sender: 1, clientMessageId: 1 }, { unique: true, partialFilterExpression: { clientMessageId: { $type: "string" } } });
export default mongoose.model("Message", messageSchema);
