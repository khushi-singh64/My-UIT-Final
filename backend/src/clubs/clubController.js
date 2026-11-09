import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import ClubCommunity from "./ClubCommunity.js";
import ClubMessage from "./ClubMessage.js";
import ClubAttachment from "./ClubAttachment.js";
import { addCommunityStream, closeCommunityStreams, publishCommunityEvent, revokeCommunityStreams } from "./clubEvents.js";
import { uploadsDirectory } from "../config/uploads.js";

const uploadDir = uploadsDirectory;
const coverTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const publicUrl = (req, fileUrl) => fileUrl ? `${req.protocol}://${req.get("host")}${fileUrl}` : "";

async function saveCover(file) {
  if (!file || typeof file.data !== "string" || !coverTypes.has(file.type)) throw new Error("Choose a JPEG, PNG, or WebP community photo.");
  const match = file.data.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[1] !== file.type) throw new Error("The selected community photo could not be read.");
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > 5 * 1024 * 1024) throw new Error("Community photos must be 5 MB or smaller.");
  const extension = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" }[file.type];
  const filename = `${randomUUID()}${extension}`;
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, filename), buffer);
  return `/uploads/${filename}`;
}

async function removeCover(fileUrl) {
  if (!fileUrl?.startsWith("/uploads/")) return;
  try { await unlink(path.join(uploadDir, path.basename(fileUrl))); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}

export async function getTrendingCommunities(_req, res) {
  const communities = await ClubCommunity.aggregate([
    { $match: { deletedAt: null } },
    { $project: { name: 1, memberCount: { $size: { $setUnion: [{ $ifNull: ["$members", []] }, []] } }, createdAt: 1 } },
    { $sort: { memberCount: -1, createdAt: -1, _id: 1 } },
    { $limit: 3 },
    { $project: { name: 1, memberCount: 1 } },
  ]);
  return res.json(communities.map((community) => ({ id: community._id, name: community.name, memberCount: community.memberCount })));
}

const idOf = (value) => String(value?._id || value?.id || value);
const isId = (value) => mongoose.isValidObjectId(value);
const isMember = (community, userId) => community.members.some((id) => idOf(id) === idOf(userId));
const uniqueMembers = (community) => [...new Set(community.members.map(idOf))];
const isOwner = (community, userId) => idOf(community.owner) === idOf(userId);
const isManager = (community, userId) => isOwner(community, userId) || community.admins.some((id) => idOf(id) === idOf(userId));
const clamp = (value, min, max, fallback) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Number(value))) : fallback;
const normalizeCoverPosition = (position = {}) => ({
  x: clamp(position?.x, 0, 100, 50),
  y: clamp(position?.y, 0, 100, 50),
  zoom: clamp(position?.zoom, 1, 2.5, 1),
});

function communityView(community, viewerId, req) {
  return {
    id: idOf(community._id), name: community.name, description: community.description,
    coverUrl: publicUrl(req, community.coverUrl),
    coverPosition: normalizeCoverPosition(community.coverPosition),
    coverPhoto: community.coverPhoto || "",
    chatMode: community.chatMode, memberCount: uniqueMembers(community).length,
    joined: isMember(community, viewerId), isOwner: isOwner(community, viewerId),
    isAdmin: community.admins.some((id) => idOf(id) === idOf(viewerId)),
    owner: community.owner?.name ? { id: idOf(community.owner._id), name: community.owner.name } : undefined,
    admins: community.admins.filter((u) => u?.name).map((u) => ({ id: idOf(u._id), name: u.name })),
    members: community.members.filter((u) => u?.name).map((u) => ({ id: idOf(u._id), name: u.name, email: u.email })),
  };
}

async function loadMemberCommunity(req, res) {
  if (!isId(req.params.communityId)) { res.status(404).json({ message: "Community not found." }); return null; }
  const community = await ClubCommunity.findOne({ _id: req.params.communityId, deletedAt: null }).select("+coverPhoto");
  if (!community) { res.status(404).json({ message: "Community not found." }); return null; }
  if (!isMember(community, req.user.userId)) { res.status(403).json({ message: "Join this community to access its content." }); return null; }
  return community;
}

export async function listCommunities(req, res) {
  const communities = await ClubCommunity.find({ deletedAt: null }).select("+coverPhoto").sort({ createdAt: -1 }).populate("owner", "name");
  return res.json(communities.map((community) => communityView(community, req.user.userId, req)));
}

export async function createCommunity(req, res) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
  if (!name || name.length > 80 || description.length > 500) return res.status(400).json({ message: "Enter a community name of up to 80 characters and description of up to 500 characters." });
  let coverUrl = "";
  try { if (req.body?.cover) coverUrl = await saveCover(req.body.cover); }
  catch (error) { return res.status(400).json({ message: error.message }); }
  const coverPosition = normalizeCoverPosition(req.body?.coverPosition);
  const coverPhoto = validateCoverPhoto(req.body?.coverPhoto, res);
  if (coverPhoto === null) { if (coverUrl) await removeCover(coverUrl).catch(() => {}); return; }
  let community;
  try { community = await ClubCommunity.create({ name, description, coverUrl, coverPosition, coverPhoto, owner: req.user.userId, members: [req.user.userId] }); }
  catch (error) { if (coverUrl) await removeCover(coverUrl).catch(() => {}); throw error; }
  await community.populate("owner", "name");
  return res.status(201).json(communityView(community, req.user.userId, req));
}

export async function getCommunity(req, res) {
  const community = await loadMemberCommunity(req, res);
  if (community) {
    await community.populate("owner admins members", "name email");
    return res.json(communityView(community, req.user.userId, req));
  }
}

export async function joinCommunity(req, res) {
  if (!isId(req.params.communityId)) return res.status(404).json({ message: "Community not found." });
  const community = await ClubCommunity.findOneAndUpdate({ _id: req.params.communityId, deletedAt: null }, { $addToSet: { members: req.user.userId } }, { new: true }).select("+coverPhoto").populate("owner", "name");
  if (!community) return res.status(404).json({ message: "Community not found." });
  publishCommunityEvent(community._id, { type: "members", memberCount: uniqueMembers(community).length });
  return res.json(communityView(community, req.user.userId, req));
}

export async function updateCommunity(req, res) {
  const community = await loadMemberCommunity(req, res);
  if (!community) return;
  if (!isManager(community, req.user.userId)) return res.status(403).json({ message: "Only the Owner or an Admin can manage this community." });
  const updates = {};
  const previousCoverUrl = community.coverUrl;
  let coverWasChanged = false;
  let replacementCoverUrl = "";
  if (req.body?.cover !== undefined) {
    try {
      coverWasChanged = true;
      replacementCoverUrl = req.body.cover ? await saveCover(req.body.cover) : "";
      updates.coverUrl = replacementCoverUrl;
    } catch (error) { return res.status(400).json({ message: error.message }); }
  }
  if (req.body?.coverPhoto !== undefined) {
    const coverPhoto = validateCoverPhoto(req.body.coverPhoto, res);
    if (coverPhoto === null) { if (replacementCoverUrl) await removeCover(replacementCoverUrl).catch(() => {}); return; }
    updates.coverPhoto = coverPhoto;
    if (req.body?.cover === undefined) {
      coverWasChanged = true;
      updates.coverUrl = "";
    }
  }
  if (req.body?.coverPosition !== undefined) updates.coverPosition = normalizeCoverPosition(req.body.coverPosition);
  if (req.body?.name !== undefined) {
    if (typeof req.body.name !== "string" || !req.body.name.trim() || req.body.name.trim().length > 80) return res.status(400).json({ message: "Community name must contain 1 to 80 characters." });
    updates.name = req.body.name.trim();
  }
  if (req.body?.description !== undefined) {
    if (typeof req.body.description !== "string" || req.body.description.trim().length > 500) return res.status(400).json({ message: "Description must be 500 characters or fewer." });
    updates.description = req.body.description.trim();
  }
  if (req.body?.chatMode !== undefined) {
    if (!["announcement", "group"].includes(req.body.chatMode)) return res.status(400).json({ message: "Choose announcement or group chat mode." });
    updates.chatMode = req.body.chatMode;
  }
  Object.assign(community, updates);
  try { await community.save(); }
  catch (error) { if (replacementCoverUrl) await removeCover(replacementCoverUrl).catch(() => {}); throw error; }
  if (coverWasChanged && previousCoverUrl !== community.coverUrl) await removeCover(previousCoverUrl).catch(() => {});
  publishCommunityEvent(community._id, { type: "settings", community: { name: community.name, description: community.description, chatMode: community.chatMode } });
  return res.json(communityView(community, req.user.userId, req));
}

export async function deleteCommunity(req, res) {
  if (!isId(req.params.communityId)) return res.status(404).json({ message: "Community not found." });
  const community = await ClubCommunity.findOne({ _id: req.params.communityId, deletedAt: null });
  if (!community) return res.status(404).json({ message: "Community not found." });
  const isPlatformAdmin = String(req.user.role || "").toLowerCase() === "admin";
  if (!isPlatformAdmin && !isOwner(community, req.user.userId)) return res.status(403).json({ message: "Only this community's Owner or a My-UIT Main Admin can delete it." });

  closeCommunityStreams(community._id);
  await ClubMessage.deleteMany({ community: community._id });
  await ClubAttachment.deleteMany({ community: community._id });
  await removeCover(community.coverUrl);
  await ClubCommunity.deleteOne({ _id: community._id });
  return res.json({ message: "Community deleted." });
}

function validateCoverPhoto(value, res) {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string") { res.status(400).json({ message: "Choose a valid image." }); return null; }
  const match = value.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match || Buffer.byteLength(match[2], "base64") > 2 * 1024 * 1024) { res.status(400).json({ message: "Community photos must be JPEG, PNG, or WebP images up to 2 MB." }); return null; }
  return value;
}

export async function setAdmin(req, res) {
  const community = await loadMemberCommunity(req, res);
  if (!community) return;
  if (!isOwner(community, req.user.userId)) return res.status(403).json({ message: "Only the Owner can appoint or remove Admins." });
  if (!isId(req.params.userId) || !isMember(community, req.params.userId) || isOwner(community, req.params.userId)) return res.status(400).json({ message: "Choose a community member to manage." });
  const alreadyAdmin = community.admins.some((id) => idOf(id) === req.params.userId);
  if (alreadyAdmin) community.admins = community.admins.filter((id) => idOf(id) !== req.params.userId);
  else community.admins.push(req.params.userId);
  await community.save();
  publishCommunityEvent(community._id, { type: "members" });
  await community.populate("owner admins members", "name email");
  return res.json(communityView(community, req.user.userId, req));
}

export async function removeMember(req, res) {
  const community = await loadMemberCommunity(req, res);
  if (!community) return;
  const targetId = req.params.userId === "me" ? req.user.userId : req.params.userId;
  if (!isId(targetId) || !isMember(community, targetId)) return res.status(404).json({ message: "Member not found." });
  if (isOwner(community, targetId)) return res.status(400).json({ message: "The community Owner cannot leave. Transfer ownership first." });
  if (targetId !== req.user.userId) {
    if (!isManager(community, req.user.userId)) return res.status(403).json({ message: "Only the Owner or an Admin can remove members." });
    if (!isOwner(community, req.user.userId) && community.admins.some((id) => idOf(id) === targetId)) return res.status(403).json({ message: "Admins cannot remove other Admins." });
  }
  const updatedCommunity = await ClubCommunity.findByIdAndUpdate(community._id, { $pull: { members: targetId, admins: targetId } }, { new: true });
  if (!updatedCommunity) return res.status(404).json({ message: "Community not found." });
  revokeCommunityStreams(community._id, targetId);
  const memberCount = uniqueMembers(updatedCommunity).length;
  publishCommunityEvent(community._id, { type: "members", memberCount });
  return res.json({ message: "Member removed.", memberCount });
}

function messageView(message, viewerId) {
  return {
    id: idOf(message._id), text: message.text, createdAt: message.createdAt,
    isMine: idOf(message.sender._id) === idOf(viewerId),
    sender: { id: idOf(message.sender._id), name: message.sender.name },
    attachment: message.attachment ? {
      id: idOf(message.attachment._id), filename: message.attachment.filename,
      mimeType: message.attachment.mimeType,
      url: `/api/clubs/${idOf(message.community)}/attachments/${idOf(message.attachment._id)}`,
    } : null,
  };
}

export async function listMessages(req, res) {
  const community = await loadMemberCommunity(req, res);
  if (!community) return;
  const messages = await ClubMessage.find({ community: community._id }).populate("sender", "name").populate("attachment", "filename mimeType").sort({ createdAt: 1 }).limit(300);
  return res.json(messages.map((message) => messageView(message, req.user.userId)));
}

export async function sendMessage(req, res) {
  const community = await loadMemberCommunity(req, res);
  if (!community) return;
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  const file = req.body?.attachment;
  if (community.chatMode === "announcement" && !isManager(community, req.user.userId)) return res.status(403).json({ message: "Only the Owner and Admins can send messages in Announcement Mode." });
  if (text.length > 2000) return res.status(400).json({ message: "Messages can contain up to 2000 characters." });
  if (!text && !file) return res.status(400).json({ message: "Write a message or attach a file." });
  let attachment = null;
  if (file) {
    if (typeof file.data !== "string" || typeof file.filename !== "string" || typeof file.mimeType !== "string") return res.status(400).json({ message: "Invalid attachment." });
    const match = file.data.match(/^data:([\w.+/-]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match || match[1] !== file.mimeType || Buffer.byteLength(match[2], "base64") > 8 * 1024 * 1024) return res.status(400).json({ message: "Attachments must be valid files up to 8 MB." });
    attachment = await ClubAttachment.create({ community: community._id, filename: file.filename.slice(0, 180), mimeType: file.mimeType.slice(0, 120), data: Buffer.from(match[2], "base64") });
  }
  const message = await ClubMessage.create({ community: community._id, sender: req.user.userId, text, attachment: attachment?._id || null });
  await message.populate("sender", "name");
  await message.populate("attachment", "filename mimeType");
  const result = messageView(message, req.user.userId);
  publishCommunityEvent(community._id, { type: "message", message: result });
  return res.status(201).json(result);
}

export async function streamCommunity(req, res) {
  const community = await loadMemberCommunity(req, res);
  if (!community) return;
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  res.flushHeaders();
  res.write(`event: ready\ndata: ${JSON.stringify({ type: "ready" })}\n\n`);
  addCommunityStream(community._id, res, req.user.userId);
}

export async function getAttachment(req, res) {
  const community = await loadMemberCommunity(req, res);
  if (!community) return;
  if (!isId(req.params.attachmentId)) return res.status(404).json({ message: "Attachment not found." });
  const attachment = await ClubAttachment.findOne({ _id: req.params.attachmentId, community: community._id }).select("+data");
  if (!attachment) return res.status(404).json({ message: "Attachment not found." });
  const inline = attachment.mimeType.startsWith("image/") || attachment.mimeType.startsWith("video/");
  res.set({ "Content-Type": attachment.mimeType, "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(attachment.filename)}`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
  return res.send(attachment.data);
}
