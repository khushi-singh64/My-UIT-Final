import Event from "./Event.js";
import Profile from "../profile/Profile.js";
import { ANNOUNCEMENTS_CATEGORY } from "../announcements/category.js";
import { CLUBS_SOCIETIES_CATEGORY } from "../clubs-societies/category.js";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import { uploadsDirectory } from "../config/uploads.js";

const categories = ["Event", "Classroom", ANNOUNCEMENTS_CATEGORY, "Competition", "Placement", "Campus", "Classrooms & Labs", CLUBS_SOCIETIES_CATEGORY];
const canManageAnnouncements = (user) => ["admin", "teacher"].includes(user?.role?.toLowerCase());
const studentPostCategories = new Set(["Event", "Classroom", "Competition", "Placement", "Campus", "Classrooms & Labs", CLUBS_SOCIETIES_CATEGORY]);
const canCreatePost = (user, category) => {
  const role = user?.role?.toLowerCase();
  if (role === "admin") return true;
  if (role === "teacher") return categories.includes(category);
  if (role === "student") return studentPostCategories.has(category);
  return false;
};
const mediaTypes = { "image/png": ["image", ".png"], "image/jpeg": ["image", ".jpg"], "image/jpg": ["image", ".jpg"], "image/webp": ["image", ".webp"], "image/gif": ["image", ".gif"], "video/mp4": ["video", ".mp4"], "video/webm": ["video", ".webm"], "video/ogg": ["video", ".ogv"] };

async function storeMedia(buffer, extension, req) {
  const filename = `${randomUUID()}${extension}`;
  await writeFile(path.join(uploadsDirectory, filename), buffer, { flag: "wx" });
  return `${req.protocol}://${req.get("host")}/uploads/${filename}`;
}

function isValidDateTime(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return false;
  const parsed = new Date(`${date}T${time}:00`);
  return !Number.isNaN(parsed.getTime()) &&
    parsed.getFullYear() === Number(date.slice(0, 4)) &&
    parsed.getMonth() + 1 === Number(date.slice(5, 7)) &&
    parsed.getDate() === Number(date.slice(8, 10));
}

function eventResponse(event, viewerId) {
  const eventDateTime = new Date(`${event.date}T${event.time}:00`);
  // Records created before category selection were Events in the original app.
  const storedCategory = event.category || event.type || "Event";
  const isEventPost = [event.category, event.type].some(
    (value) => typeof value === "string" && value.trim().toLowerCase() === "event",
  );
  const isCompetitionPost = [event.category, event.type].some(
    (value) => typeof value === "string" && value.trim().toLowerCase() === "competition",
  );
  const isPlacementPost = [event.category, event.type].some((value) => typeof value === "string" && value.trim().toLowerCase() === "placement");
  const isCampusPost = [event.category, event.type].some((value) => typeof value === "string" && value.trim().toLowerCase() === "campus");
  const isAnnouncementPost = [event.category, event.type].some((value) => typeof value === "string" && value.trim().toLowerCase() === ANNOUNCEMENTS_CATEGORY.toLowerCase());
  const isClubsSocietiesPost = [event.category, event.type].some((value) => typeof value === "string" && value.trim().toLowerCase() === CLUBS_SOCIETIES_CATEGORY.toLowerCase());
  const category = isCompetitionPost ? "Competition" : isEventPost ? "Event" : isPlacementPost ? "Placement" : isCampusPost ? "Campus" : isAnnouncementPost ? ANNOUNCEMENTS_CATEGORY : isClubsSocietiesPost ? CLUBS_SOCIETIES_CATEGORY : storedCategory;
  return {
    id: event._id,
    type: category,
    category,
    title: event.title,
    date: event.date,
    time: event.time,
    venue: event.venue,
    description: event.description,
    media: event.media?.length
      ? event.media.map((item) => ({ url: item.url, type: item.type, thumbnailUrl: item.thumbnailUrl || "" }))
      : (event.image ? [{ url: event.image, type: "image" }] : []),
    creator: { id: event.creator?._id || event.creator, name: event.creator?.name || "", role: event.creator?.role || "", photoUrl: event.creator?.photoUrl || "" },
    isFollowingCreator: Boolean(event.isFollowingCreator),
    likes: event.likes?.length || 0,
    isLiked: Boolean(viewerId && event.likes?.some((id) => id.toString() === viewerId)),
    comments: event.comments?.length || 0,
    status: !event.date ? "" : eventDateTime >= new Date() ? "Upcoming" : "Completed",
    createdAt: event.createdAt,
  };
}

export async function createEvent(req, res) {
  const body = req.body || {};
  const category = body.category;
  if (!categories.includes(category)) return res.status(400).json({ message: "Choose a valid post category." });
  if (!canCreatePost(req.user, category))
    return res.status(403).json({ message: "Your account does not have permission to publish in this section." });
  const missing = ["title", "description"].some((field) => typeof body[field] !== "string" || !body[field].trim()) ||
    (category === "Event" && ["date", "time", "venue"].some((field) => typeof body[field] !== "string" || !body[field].trim()));
  if (missing) return res.status(400).json({ message: "Complete all required Event fields." });
  if (category === "Event" && !isValidDateTime(body.date, body.time))
    return res.status(400).json({ message: "Enter a valid Event date and time." });
  if (body.title.trim().length > 160 || (body.venue || "").trim().length > 200 || body.description.trim().length > 5000)
    return res.status(400).json({ message: "One or more Event fields are too long." });
  if (!Array.isArray(body.media) || body.media.length === 0)
    return res.status(400).json({ message: "Add at least one Event photo or video." });
  const decodedMedia = [];
  let imageBytes = 0;
  for (const item of body.media) {
    const match = typeof item?.url === "string" && item.url.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif)|video\/(?:mp4|webm|ogg));base64,([A-Za-z0-9+/=]+)$/);
    const config = match && mediaTypes[match[1]];
    if (!config || config[0] !== item.type) return res.status(400).json({ message: "Choose valid Event photos or videos." });
    const buffer = Buffer.from(match[2], "base64");
    if (!buffer.length || buffer.toString("base64") !== match[2]) return res.status(400).json({ message: "Choose valid Event photos or videos." });
    if (item.type === "video" && buffer.length > 20 * 1024 * 1024) return res.status(413).json({ message: "Video size must be 20 MB or less." });
    if (item.type === "image") imageBytes += buffer.length;
    let thumbnail = null;
    if (item.thumbnailUrl) {
      const thumbnailMatch = typeof item.thumbnailUrl === "string" && item.thumbnailUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      const thumbnailConfig = thumbnailMatch && mediaTypes[thumbnailMatch[1]];
      if (!thumbnailConfig || thumbnailConfig[0] !== "image") return res.status(400).json({ message: "Choose a valid video thumbnail image." });
      const thumbnailBuffer = Buffer.from(thumbnailMatch[2], "base64");
      if (!thumbnailBuffer.length || thumbnailBuffer.toString("base64") !== thumbnailMatch[2]) return res.status(400).json({ message: "Choose a valid video thumbnail image." });
      imageBytes += thumbnailBuffer.length;
      thumbnail = { buffer: thumbnailBuffer, extension: thumbnailConfig[1] };
    }
    if (thumbnail && item.type !== "video") return res.status(400).json({ message: "Only videos can have a thumbnail." });
    decodedMedia.push({ buffer, type: item.type, extension: config[1], thumbnail });
  }
  if (imageBytes > 10 * 1024 * 1024) return res.status(413).json({ message: "Image files must total 10 MB or less." });

  await mkdir(uploadsDirectory, { recursive: true });
  const media = await Promise.all(decodedMedia.map(async ({ buffer, type, extension, thumbnail }) => {
    const url = await storeMedia(buffer, extension, req);
    const thumbnailUrl = thumbnail ? await storeMedia(thumbnail.buffer, thumbnail.extension, req) : "";
    return { url, type, thumbnailUrl };
  }));

  const event = await Event.create({
    title: body.title.trim(), category, date: body.date || "", time: body.time || "",
    venue: (body.venue || "").trim(), description: body.description.trim(),
    media, creator: req.user.userId,
  });
  if (category.toLowerCase() === ANNOUNCEMENTS_CATEGORY.toLowerCase()) {
    const recipients = await User.find({ _id: { $ne: req.user.userId }, disabled: { $ne: true } }).select("_id").lean();
    if (recipients.length) await Notification.bulkWrite(recipients.map(({ _id }) => ({
      updateOne: {
        filter: { recipient: _id, type: "announcement", sourceId: event._id },
        update: { $setOnInsert: { title: body.title.trim(), preview: body.description.trim().slice(0, 240) } },
        upsert: true,
      },
    })), { ordered: false });
  }
  await event.populate("creator", "name role");
  const creatorProfile = await Profile.findOne({ user: req.user.userId }).select("photoUrl");
  event.creator.photoUrl = creatorProfile?.photoUrl || "";
  return res.status(201).json(eventResponse(event, req.user.userId));
}

export async function updateEvent(req, res) {
  const event = await Event.findById(req.params.eventId);
  if (!event) return res.status(404).json({ message: "Post not found." });
  const isAnnouncement = [event.category, event.type].some((value) => typeof value === "string" && value.trim().toLowerCase() === ANNOUNCEMENTS_CATEGORY.toLowerCase());
  if (!isAnnouncement || !canManageAnnouncements(req.user)) return res.status(403).json({ message: "Only Admins or authorized Teachers can edit announcements." });
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
  if (!title || !description || title.length > 160 || description.length > 5000)
    return res.status(400).json({ message: "Enter a title and description within the allowed lengths." });
  event.title = title;
  event.description = description;
  await event.save();
  await event.populate("creator", "name role");
  const creatorProfile = await Profile.findOne({ user: event.creator._id }).select("photoUrl");
  event.creator.photoUrl = creatorProfile?.photoUrl || "";
  return res.json(eventResponse(event, req.user.userId));
}

export async function getEvents(req, res) {
  const filter = {};
  if (req.query.creator) filter.creator = req.query.creator;
  if (typeof req.query.category === "string" && req.query.category.trim().toLowerCase() === "event") {
    // The same Event collection powers home, profiles, and Events. Match old
    // records whose category/type casing differs from the current write format.
    filter.$or = [
      { category: /^event$/i },
      { type: /^event$/i },
      // Legacy Event records predate category/type and store neither field.
      { $and: [{ category: { $exists: false } }, { type: { $exists: false } }] },
    ];
  } else if (typeof req.query.category === "string" && /^competition$/i.test(req.query.category.trim())) {
    // Competition posts share the same collection; read both current category
    // records and legacy records that stored their category in `type`.
    filter.$or = [
      { category: /^competition$/i },
      { type: /^competition$/i },
    ];
  } else if (typeof req.query.category === "string" && /^(placement|campus)$/i.test(req.query.category.trim())) {
    const category = new RegExp(`^${req.query.category.trim()}$`, "i");
    filter.$or = [{ category }, { type: category }];
  } else if (typeof req.query.category === "string" && req.query.category.trim().toLowerCase() === ANNOUNCEMENTS_CATEGORY.toLowerCase()) {
    const category = new RegExp(`^${ANNOUNCEMENTS_CATEGORY}$`, "i");
    filter.$or = [{ category }, { type: category }];
  } else if (typeof req.query.category === "string" && req.query.category.trim().toLowerCase() === CLUBS_SOCIETIES_CATEGORY.toLowerCase()) {
    const category = new RegExp(`^${CLUBS_SOCIETIES_CATEGORY.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
    filter.$or = [{ category }, { type: category }];
  } else if (typeof req.query.category === "string" && /^classroom$/i.test(req.query.category.trim())) {
    filter.$or = [{ category: /^classroom$/i }, { type: /^classroom$/i }];
  } else if (typeof req.query.category === "string" && /^classrooms?\s*&\s*labs$/i.test(req.query.category.trim())) {
    // Classroom & Labs has appeared with both singular and plural labels.
    // Read either legacy spelling from the shared post collection, regardless
    // of whether the category was stored in `category` or the older `type`.
    const classroomCategory = /^classrooms?\s*&\s*labs$/i;
    filter.$or = [
      { category: classroomCategory },
      { type: classroomCategory },
    ];
  } else if (req.query.category) {
    filter.category = req.query.category;
  }
  const disabledCreators = await User.find({ disabled: true }).distinct("_id");
  if (disabledCreators.length) filter.$and = [...(filter.$and || []), { creator: { $nin: disabledCreators } }];
  const events = await Event.find(filter).populate("creator", "name role").sort({ createdAt: -1, _id: -1 });
  const viewerId = req.user?.userId;
  let follows = new Map();
  if (viewerId && events.length) {
    const profiles = await Profile.find({ user: { $in: events.map((event) => event.creator._id) } }).select("user followers photoUrl");
    follows = new Map(profiles.map((profile) => [profile.user.toString(), { followed: profile.followers.some((id) => id.toString() === viewerId), photoUrl: profile.photoUrl }]));
  }
  return res.json(events.map((event) => {
    const response = eventResponse(event, viewerId);
    const creatorProfile = follows.get(event.creator._id.toString());
    response.isFollowingCreator = creatorProfile?.followed || false;
    response.creator.photoUrl = creatorProfile?.photoUrl || "";
    return response;
  }));
}

export async function getUpcomingEvents(_req, res) {
  const disabledCreators = await User.find({ disabled: true }).distinct("_id");
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const currentTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const events = await Event.find({
    creator: { $nin: disabledCreators },
    $and: [
      { $or: [
        { category: /^event$/i },
        { type: /^event$/i },
        { $and: [{ category: { $exists: false } }, { type: { $exists: false } }] },
      ] },
      { $or: [
        { date: { $gt: today } },
        { date: today, time: { $gte: currentTime } },
      ] },
    ],
    date: /^\d{4}-\d{2}-\d{2}$/,
    time: /^\d{2}:\d{2}$/,
  }).select("title date time venue").sort({ date: 1, time: 1, _id: 1 }).limit(20).lean();
  const upcoming = events.filter((event) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date) || !/^\d{2}:\d{2}$/.test(event.time)) return false;
    const when = new Date(`${event.date}T${event.time}:00`);
    return !Number.isNaN(when.getTime()) &&
      when.getFullYear() === Number(event.date.slice(0, 4)) &&
      when.getMonth() + 1 === Number(event.date.slice(5, 7)) &&
      when.getDate() === Number(event.date.slice(8, 10)) &&
      when >= now;
  }).slice(0, 3);
  return res.json(upcoming.map((event) => ({ id: event._id, title: event.title, date: event.date, time: event.time, venue: event.venue })));
}

export async function toggleEventLike(req, res) {
  const event = await Event.findById(req.params.eventId);
  if (!event) return res.status(404).json({ message: "Event not found." });
  if ([event.category, event.type].some((value) => typeof value === "string" && value.trim().toLowerCase() === ANNOUNCEMENTS_CATEGORY.toLowerCase()))
    return res.status(403).json({ message: "Announcements are read only." });
  const alreadyLiked = event.likes.some((id) => id.toString() === req.user.userId);
  const update = alreadyLiked ? { $pull: { likes: req.user.userId } } : { $addToSet: { likes: req.user.userId } };
  const updated = await Event.findByIdAndUpdate(event._id, update, { new: true });
  return res.json({ likes: updated.likes.length, isLiked: !alreadyLiked });
}

export async function getEventComments(req, res) {
  const event = await Event.findById(req.params.eventId).populate("comments.author", "name");
  if (!event) return res.status(404).json({ message: "Event not found." });
  return res.json(event.comments.map((comment) => ({
    id: comment._id, text: comment.text, author: comment.author.name, createdAt: comment.createdAt,
  })));
}

export async function addEventComment(req, res) {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > 1000)
    return res.status(400).json({ message: "Comment must contain 1 to 1000 characters." });
  const event = await Event.findById(req.params.eventId);
  if (!event) return res.status(404).json({ message: "Event not found." });
  if ([event.category, event.type].some((value) => typeof value === "string" && value.trim().toLowerCase() === ANNOUNCEMENTS_CATEGORY.toLowerCase()))
    return res.status(403).json({ message: "Announcements are read only." });
  event.comments.push({ author: req.user.userId, text });
  await event.save();
  await event.populate("comments.author", "name");
  const comment = event.comments.at(-1);
  return res.status(201).json({ id: comment._id, text: comment.text, author: comment.author.name, createdAt: comment.createdAt, count: event.comments.length });
}

export async function deleteEvent(req, res) {
  const event = await Event.findById(req.params.eventId);
  if (!event) return res.status(404).json({ message: "Post not found." });
  const isAnnouncement = [event.category, event.type].some((value) => typeof value === "string" && value.trim().toLowerCase() === ANNOUNCEMENTS_CATEGORY.toLowerCase());
  if (isAnnouncement ? !canManageAnnouncements(req.user) : event.creator.toString() !== req.user.userId)
    return res.status(403).json({ message: isAnnouncement ? "Only Admins or authorized Teachers can delete announcements." : "You can only delete your own post." });
  await event.deleteOne();
  return res.json({ message: "Post deleted." });
}
