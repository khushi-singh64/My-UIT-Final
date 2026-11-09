import User from "../models/User.js";
import Event from "../posts/Event.js";
import ClubCommunity from "../clubs/ClubCommunity.js";
import { deleteCommunity as removeCommunity } from "../clubs/clubController.js";
import Profile from "../profile/Profile.js";
import mongoose from "mongoose";

const userView = (user, photoUrl = "") => ({ id: user._id, name: user.name, email: user.email, collegeId: user.collegeId, role: user.role, disabled: user.disabled, status: user.accountStatus === "deleted" ? "deleted" : user.disabled ? "suspended" : "active", photoUrl, createdAt: user.createdAt, deletedAt: user.deletedAt, deletedBy: user.deletedBy, accountStatusHistory: user.accountStatusHistory || [] });

export async function listUsers(_req, res) {
  const users = await User.find().select("name email collegeId role disabled createdAt accountStatus deletedAt deletedBy restoredAt restoredBy accountStatusHistory").sort({ createdAt: -1 });
  const profiles = await Profile.find({ user: { $in: users.map((user) => user._id) } }).select("user photoUrl").lean();
  const photoByUser = new Map(profiles.map((profile) => [profile.user.toString(), profile.photoUrl || ""]));
  return res.json(users.map((user) => userView(user, photoByUser.get(user._id.toString()) || "")));
}

export async function updateUser(req, res) {
  const { action } = req.body || {};
  if (!["promote", "demote", "suspend", "restore", "delete"].includes(action)) return res.status(400).json({ message: "Invalid user action." });
  if (!mongoose.isValidObjectId(req.params.userId)) return res.status(400).json({ message: "Invalid user ID." });
  if (req.params.userId.toLowerCase() === req.user.userId.toLowerCase()) return res.status(400).json({ message: "You cannot change your own Admin access or status." });
  const user = await User.findById(req.params.userId).select("+roleBeforeAdmin");
  if (!user) return res.status(404).json({ message: "User not found." });
  if (action === "promote" && user.role?.toLowerCase() !== "admin") {
    user.roleBeforeAdmin = user.role;
    user.role = "admin";
    await user.save();
    return res.json(userView(user));
  }
  if (["demote", "suspend", "delete"].includes(action) && user.role?.toLowerCase() === "admin" && !user.disabled) {
    const activeAdmins = await User.countDocuments({ role: /^admin$/i, disabled: { $ne: true }, accountStatus: { $ne: "deleted" } });
    if (activeAdmins <= 1) return res.status(400).json({ message: "You cannot deactivate or demote the last active administrator." });
  }
  if (action === "demote" && user.role?.toLowerCase() === "admin") {
    user.role = user.roleBeforeAdmin || (user.collegeId ? "STUDENT" : "PUBLIC");
    user.roleBeforeAdmin = undefined;
  }
  if (action === "suspend") {
    user.disabled = true;
    user.accountStatus = "suspended";
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.accountStatusHistory.push({ action: "suspended", admin: req.user.userId, at: new Date() });
  }
  if (action === "delete") {
    user.disabled = true;
    user.accountStatus = "deleted";
    user.deletedAt = new Date();
    user.deletedBy = req.user.userId;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.accountStatusHistory.push({ action: "deleted", admin: req.user.userId, at: user.deletedAt });
  }
  if (action === "restore") {
    const wasDeleted = user.accountStatus === "deleted";
    user.disabled = false;
    user.accountStatus = "active";
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    if (wasDeleted) { user.restoredAt = new Date(); user.restoredBy = req.user.userId; }
    user.accountStatusHistory.push({ action: wasDeleted ? "restored" : "unsuspended", admin: req.user.userId, at: new Date() });
  }
  await user.save();
  const profile = await Profile.findOne({ user: user._id }).select("photoUrl").lean();
  return res.json(userView(user, profile?.photoUrl || ""));
}

export async function listPosts(_req, res) {
  const posts = await Event.find({ $nor: [{ category: /^Announcement$/i }, { type: /^Announcement$/i }] }).populate("creator", "name email").sort({ createdAt: -1 });
  return res.json(posts.map((post) => ({
    id: post._id,
    title: post.title,
    category: post.category || post.type || "Event",
    description: post.description,
    media: post.media?.length ? post.media.map(({ url, type, thumbnailUrl }) => ({ url, type, thumbnailUrl })) : (post.image ? [{ url: post.image, type: "image" }] : []),
    creator: post.creator?.name || "Unknown",
    createdAt: post.createdAt,
  })));
}

export async function deletePost(req, res) {
  const post = await Event.findById(req.params.postId);
  if (!post) return res.status(404).json({ message: "Post not found." });
  if ([post.category, post.type].some((category) => typeof category === "string" && category.trim().toLowerCase() === "announcement")) return res.status(403).json({ message: "Announcements are managed through the existing Announcements page." });
  await post.deleteOne();
  return res.json({ message: "Post deleted." });
}

export async function listCommunities(_req, res) {
  const communities = await ClubCommunity.find({ deletedAt: null }).populate("owner", "name email").sort({ createdAt: -1 });
  return res.json(communities.map((community) => ({
    id: community._id.toString(), name: community.name, description: community.description,
    owner: community.owner?.name || "Unknown", memberCount: community.members.length,
    createdAt: community.createdAt,
  })));
}

export async function deleteManagedCommunity(req, res) {
  return removeCommunity(req, res);
}
