import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import Profile from "../profile/Profile.js";
import Event from "../posts/Event.js";
import { ANNOUNCEMENTS_CATEGORY } from "../announcements/category.js";

export async function listNotifications(req, res) {
  const recipient = req.user.userId;
  const [items, unreadCount] = await Promise.all([
    Notification.find({ recipient }).sort({ createdAt: -1, _id: -1 }).limit(100)
      .populate("sender", "name")
      .lean(),
    Notification.countDocuments({ recipient, readAt: null }),
  ]);
  const senderIds = items.filter((item) => item.sender?._id).map((item) => item.sender._id);
  const profiles = await Profile.find({ user: { $in: senderIds } }).select("user photoUrl").lean();
  const photoById = new Map(profiles.map((profile) => [profile.user.toString(), profile.photoUrl || ""]));
  const announcementIds = items.filter((item) => item.type === "announcement").map((item) => item.sourceId);
  const announcements = await Event.find({
    _id: { $in: announcementIds },
    $or: [
      { category: new RegExp(`^${ANNOUNCEMENTS_CATEGORY}$`, "i") },
      { type: new RegExp(`^${ANNOUNCEMENTS_CATEGORY}$`, "i") },
    ],
  }).select("title description createdAt").lean();
  const announcementById = new Map(announcements.map((event) => [event._id.toString(), event]));
  return res.json({ unreadCount, items: items.map((item) => ({
    id: item._id.toString(), type: item.type, sourceId: item.sourceId.toString(),
    title: announcementById.get(item.sourceId.toString())?.title || item.title,
    preview: (announcementById.get(item.sourceId.toString())?.description || item.preview).slice(0, 240),
    createdAt: announcementById.get(item.sourceId.toString())?.createdAt || item.createdAt,
    read: Boolean(item.readAt), sender: item.sender ? {
      id: item.sender._id.toString(), name: item.sender.name,
      photoUrl: photoById.get(item.sender._id.toString()) || "",
    } : null,
  })) });
}

export async function markNotificationRead(req, res) {
  if (!mongoose.isValidObjectId(req.params.notificationId)) return res.status(400).json({ message: "Invalid notification ID." });
  const result = await Notification.updateOne(
    { _id: req.params.notificationId, recipient: req.user.userId, readAt: null },
    { $set: { readAt: new Date() } },
  );
  if (!result.matchedCount) {
    const exists = await Notification.exists({ _id: req.params.notificationId, recipient: req.user.userId });
    if (!exists) return res.status(404).json({ message: "Notification not found." });
  }
  return res.json({ read: true });
}

export async function markAllNotificationsRead(req, res) {
  await Notification.updateMany({ recipient: req.user.userId, readAt: null }, { $set: { readAt: new Date() } });
  return res.json({ read: true });
}
