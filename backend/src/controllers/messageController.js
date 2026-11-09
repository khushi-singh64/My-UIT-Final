import Message from "../models/Message.js";
import User from "../models/User.js";
import Profile from "../profile/Profile.js";
import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import ConversationView from "../models/ConversationView.js";

const discoverableRoles = ["STUDENT", "student", "TEACHER", "teacher", "PUBLIC", "public"];

function usernameFor(name, userId) {
  const slug = String(name || "user").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "") || "user";
  return `@${slug}.${userId.slice(-4)}`;
}

export async function getInbox(req, res) {
  const viewerId = req.user.userId;
  const profile = await Profile.findOne({ user: viewerId }).select("following").lean();
  const viewerObjectId = new mongoose.Types.ObjectId(viewerId);
  const conversations = await Message.aggregate([
    { $match: { $or: [{ sender: viewerObjectId }, { recipient: viewerObjectId }] } },
    { $sort: { createdAt: -1, _id: -1 } },
    { $group: {
      _id: { $cond: [{ $eq: ["$sender", viewerObjectId] }, "$recipient", "$sender"] },
      latest: { $first: "$$ROOT" },
    } },
  ]);
  const latestByPeer = new Map(conversations.map(({ _id, latest }) => [_id.toString(), latest]));
  const views = await ConversationView.find({ user: viewerId }).select("peer deletedAt").lean();
  const deletedAtByPeer = new Map(views.map((view) => [view.peer.toString(), view.deletedAt]));
  const peerIds = [...new Set([...(profile?.following || []).map((id) => id.toString()), ...latestByPeer.keys()])];
  const followingIds = new Set((profile?.following || []).map((id) => id.toString()));
  const users = await User.find({ _id: { $in: peerIds }, disabled: { $ne: true }, role: { $in: discoverableRoles } }).select("name").lean();
  const profiles = await Profile.find({ user: { $in: users.map((user) => user._id) } }).select("user photoUrl").lean();
  const photoByUser = new Map(profiles.map((item) => [item.user.toString(), item.photoUrl || ""]));
  const inbox = users.map((user) => {
    const id = user._id.toString();
    const latest = latestByPeer.get(id);
    const deletedAt = deletedAtByPeer.get(id);
    if (deletedAt && (!latest || new Date(latest.createdAt) <= deletedAt)) return null;
    return {
      id,
      name: user.name,
      username: usernameFor(user.name, id),
      photoUrl: photoByUser.get(id) || "",
      isFollowing: followingIds.has(id),
      latestMessage: latest ? {
        text: latest.text,
        createdAt: latest.createdAt,
        isMine: latest.sender.toString() === viewerId,
      } : null,
    };
  }).filter(Boolean).sort((a, b) => new Date(b.latestMessage?.createdAt || 0) - new Date(a.latestMessage?.createdAt || 0) || a.name.localeCompare(b.name));
  return res.json(inbox);
}

async function canAccessConversation(viewerId, peerId) {
  const [profile, existingMessage] = await Promise.all([
    Profile.findOne({ user: viewerId }).select("following").lean(),
    Message.exists({
      $or: [
        { sender: viewerId, recipient: peerId },
        { sender: peerId, recipient: viewerId },
      ],
    }),
  ]);
  const isFollowing = profile?.following.some((id) => id.toString() === peerId.toString()) || false;
  return { allowed: isFollowing || Boolean(existingMessage), isFollowing, hasConversation: Boolean(existingMessage) };
}

async function getRecipient(req, res) {
  if (!mongoose.isValidObjectId(req.params.userId)) {
    res.status(400).json({ message: "Invalid recipient user ID." });
    return null;
  }
  if (req.params.userId.toLowerCase() === req.user.userId.toLowerCase()) {
    res.status(400).json({ message: "You cannot message yourself." });
    return null;
  }
  const user = await User.findById(req.params.userId).select("_id name disabled");
  if (!user || user.disabled) {
    res.status(404).json({ message: "User not found." });
    return null;
  }
  return user;
}

function messageResponse(message, viewerId) {
  return {
    id: message._id,
    text: message.text,
    createdAt: message.createdAt,
    isMine: message.sender._id.toString() === viewerId,
    sender: message.sender.name,
    sharedPost: message.sharedPost ? { id: message.sharedPost._id, title: message.sharedPost.title, category: message.sharedPost.category, description: message.sharedPost.description, media: message.sharedPost.media } : null,
  };
}

export async function getThread(req, res) {
  const recipient = await getRecipient(req, res);
  if (!recipient) return;
  const viewerId = req.user.userId;
  const access = await canAccessConversation(viewerId, recipient._id);
  if (!access.allowed) return res.status(403).json({ message: "Follow this user to start a conversation." });
  const view = await ConversationView.findOne({ user: viewerId, peer: recipient._id }).select("clearedAt").lean();
  const messages = await Message.find({
    $or: [
      { sender: viewerId, recipient: recipient._id },
      { sender: recipient._id, recipient: viewerId },
    ],
    ...(view ? { createdAt: { $gt: view.clearedAt } } : {}),
  }).populate("sender", "name").populate("sharedPost", "title category description media image").sort({ createdAt: 1 });
  return res.json(messages.map((message) => messageResponse(message, viewerId)));
}

export async function clearThread(req, res) {
  const recipient = await getRecipient(req, res);
  if (!recipient) return;
  const viewerId = req.user.userId;
  const hasConversation = await Message.exists({
    $or: [
      { sender: viewerId, recipient: recipient._id },
      { sender: recipient._id, recipient: viewerId },
    ],
  });
  if (!hasConversation) return res.status(404).json({ message: "Conversation not found." });
  await ConversationView.findOneAndUpdate(
    { user: viewerId, peer: recipient._id },
    { $set: { clearedAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return res.json({ cleared: true });
}

export async function deleteThreadForUser(req, res) {
  const recipient = await getRecipient(req, res);
  if (!recipient) return;
  const viewerId = req.user.userId;
  const hasConversation = await Message.exists({
    $or: [
      { sender: viewerId, recipient: recipient._id },
      { sender: recipient._id, recipient: viewerId },
    ],
  });
  if (!hasConversation) return res.status(404).json({ message: "Conversation not found." });
  await ConversationView.findOneAndUpdate(
    { user: viewerId, peer: recipient._id },
    { $set: { deletedAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return res.json({ deleted: true });
}

export async function sendMessage(req, res) {
  const recipient = await getRecipient(req, res);
  if (!recipient) return;
  const access = await canAccessConversation(req.user.userId, recipient._id);
  if (!access.allowed) return res.status(403).json({ message: "Follow this user to start a conversation." });
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > 2000)
    return res.status(400).json({ message: "Message must contain 1 to 2000 characters." });
  const sharedPostId = req.body?.sharedPostId;
  if (sharedPostId) {
    if (!mongoose.isValidObjectId(sharedPostId)) return res.status(400).json({ message: "Invalid post ID." });
    const { default: Event } = await import("../posts/Event.js");
    if (!(await Event.exists({ _id: sharedPostId }))) return res.status(404).json({ message: "Post not found." });
  }
  const clientMessageId = typeof req.body?.clientMessageId === "string" ? req.body.clientMessageId.trim() : "";
  if (clientMessageId && (clientMessageId.length > 80 || !/^[a-zA-Z0-9-]+$/.test(clientMessageId)))
    return res.status(400).json({ message: "Invalid message request ID." });
  let message;
  if (clientMessageId) {
    try {
      message = await Message.findOneAndUpdate(
        { sender: req.user.userId, clientMessageId },
        { $setOnInsert: { sender: req.user.userId, recipient: recipient._id, text, sharedPost: sharedPostId || null, clientMessageId } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
      if (message.recipient.toString() !== recipient._id.toString()) return res.status(409).json({ message: "Message request ID was already used." });
    } catch (error) {
      if (error.code !== 11000) throw error;
      message = await Message.findOne({ sender: req.user.userId, clientMessageId });
      if (!message || message.recipient.toString() !== recipient._id.toString()) return res.status(409).json({ message: "Message request ID was already used." });
    }
  } else {
    message = await Message.create({ sender: req.user.userId, recipient: recipient._id, text, sharedPost: sharedPostId || null });
  }
  await message.populate("sender", "name");
  await message.populate("sharedPost", "title category description media image");
  await Notification.updateOne(
    { recipient: recipient._id, type: "message", sourceId: message._id },
    { $setOnInsert: { sender: req.user.userId, title: req.user.name, preview: text.slice(0, 240) } },
    { upsert: true },
  );
  return res.status(201).json(messageResponse(message, req.user.userId));
}
