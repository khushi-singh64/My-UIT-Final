import Profile from "./Profile.js";
import User from "../models/User.js";
import Event from "../posts/Event.js";
import mongoose from "mongoose";

const discoverableRoles = ["student", "teacher", "public"];
const isDiscoverableRole = (role) => discoverableRoles.includes(String(role || "").toLowerCase());

async function findOrCreateProfile(userId) {
  return Profile.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
}

function profileResponse(profile, user, viewerId = user._id.toString()) {
  return {
    userId: user._id,
    name: user.name,
    role: user.role,
    bio: profile.bio,
    program: profile.program,
    semester: profile.semester,
    academicDetails: profile.academicDetails,
    interests: profile.interests,
    photoUrl: profile.photoUrl,
    isFollowing: profile.followers.some((followerId) => followerId.toString() === viewerId),
    stats: {
      posts: profile.posts.length,
      followers: profile.followers.length,
      following: profile.following.length,
    },
  };
}

async function getUserAndProfile(userId) {
  const [user, profile, posts] = await Promise.all([
    User.findById(userId),
    findOrCreateProfile(userId),
    Event.countDocuments({ creator: userId }),
  ]);

  return { user, profile, posts };
}

export async function getMyProfile(req, res) {
  const { user, profile, posts } = await getUserAndProfile(req.user.userId);

  if (!user) return res.status(404).json({ message: "User not found." });

  const response = profileResponse(profile, user);
  return res.json({ ...response, stats: { ...response.stats, posts } });
}

export async function getProfile(req, res) {
  if (!mongoose.isValidObjectId(req.params.userId)) {
    return res.status(400).json({ message: "Invalid profile user ID." });
  }
  const user = await User.findById(req.params.userId).select("name role disabled");
  if (!user || user.disabled || user.accountStatus === "deleted" || !isDiscoverableRole(user.role)) return res.status(404).json({ message: "User not found." });
  const [profile, posts] = await Promise.all([
    findOrCreateProfile(user._id),
    Event.countDocuments({ creator: user._id }),
  ]);

  const response = profileResponse(profile, user, req.user.userId);
  return res.json({ ...response, stats: { ...response.stats, posts } });
}

export async function getFollowing(req, res) {
  const profile = await findOrCreateProfile(req.user.userId);
  const users = await User.find({ _id: { $in: profile.following }, disabled: { $ne: true }, role: { $in: ["STUDENT", "student", "TEACHER", "teacher", "PUBLIC", "public"] } }).select("name");
  return res.json(users.map((user) => ({ id: user._id, name: user.name })));
}

export async function getSuggestedUsers(req, res) {
  const limit = Math.min(30, Math.max(1, Number.parseInt(req.query.limit, 10) || 6));
  const skip = Math.max(0, Number.parseInt(req.query.skip, 10) || 0);
  const currentProfile = await findOrCreateProfile(req.user.userId);
  const excludedIds = [...new Set([req.user.userId, ...currentProfile.following.map((id) => id.toString())])];
  const users = await User.find({
    _id: { $nin: excludedIds },
    disabled: { $ne: true },
    role: { $in: ["STUDENT", "student", "TEACHER", "teacher", "PUBLIC", "public"] },
  })
    .select("name role createdAt")
    .sort({ createdAt: -1, _id: 1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();
  const hasMore = users.length > limit;
  const page = users.slice(0, limit);
  const profiles = await Profile.find({ user: { $in: page.map((user) => user._id) } })
    .select("user photoUrl program semester academicDetails bio")
    .lean();
  const profileByUser = new Map(profiles.map((profile) => [profile.user.toString(), profile]));
  return res.json({
    users: page.map((user) => {
      const profile = profileByUser.get(user._id.toString());
      return {
        id: user._id,
        name: user.name,
        role: user.role,
        photoUrl: profile?.photoUrl || "",
        program: profile?.program || "",
        semester: profile?.semester || "",
        academicDetails: profile?.academicDetails || "",
        bio: profile?.bio || "",
      };
    }),
    hasMore,
    nextSkip: skip + page.length,
  });
}

export async function searchUsers(req, res) {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 1 || query.length > 100 || /[\u0000-\u001f\u007f]/.test(query)) {
    return res.status(400).json({ message: "Enter a valid name or User ID search." });
  }
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matcher = new RegExp(escapedQuery, "i");
  const users = await User.find({
    $or: [{ name: matcher }, { collegeId: matcher }],
    disabled: { $ne: true },
    role: { $in: ["STUDENT", "student", "TEACHER", "teacher", "PUBLIC", "public"] },
  }).select("_id name collegeId").sort({ name: 1, _id: 1 }).limit(10).lean();
  const profiles = await Profile.find({ user: { $in: users.map((user) => user._id) } })
    .select("user photoUrl").lean();
  const photoByUser = new Map(profiles.map((profile) => [profile.user.toString(), profile.photoUrl || ""]));
  return res.json(users.map((user) => ({
    id: user._id,
    name: user.name,
    userId: user.collegeId || "",
    photoUrl: photoByUser.get(user._id.toString()) || "",
  })));
}

export async function updateMyProfile(req, res) {
  const { name, bio, program, semester, academicDetails, interests, photoUrl } = req.body;
  const { user, profile, posts } = await getUserAndProfile(req.user.userId);

  if (!user) return res.status(404).json({ message: "User not found." });

  if (typeof name === "string" && name.trim()) user.name = name.trim();
  if (typeof bio === "string") profile.bio = bio.trim();
  if (typeof program === "string") profile.program = program.trim();
  if (typeof semester === "string") profile.semester = semester.trim();
  if (typeof academicDetails === "string") {
    profile.academicDetails = academicDetails.trim();
  }
  if (Array.isArray(interests)) {
    profile.interests = interests
      .filter((interest) => typeof interest === "string")
      .map((interest) => interest.trim())
      .filter(Boolean);
  }
  if (typeof photoUrl === "string") profile.photoUrl = photoUrl;

  await Promise.all([user.save(), profile.save()]);
  const response = profileResponse(profile, user);
  return res.json({ ...response, stats: { ...response.stats, posts } });
}

export async function followProfile(req, res) {
  const targetUserId = req.params.userId;

  if (!mongoose.isValidObjectId(targetUserId)) {
    return res.status(400).json({ message: "Invalid profile user ID." });
  }

  if (targetUserId === req.user.userId) {
    return res.status(400).json({ message: "You cannot follow your own profile." });
  }
  const targetUser = await User.findById(targetUserId).select("role disabled");
  if (!targetUser || targetUser.disabled || !isDiscoverableRole(targetUser.role)) {
    return res.status(404).json({ message: "User not found." });
  }

  const [targetProfile, currentProfile] = await Promise.all([
    Profile.findOneAndUpdate(
      { user: targetUserId },
      { $setOnInsert: { user: targetUserId }, $addToSet: { followers: req.user.userId } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ),
    Profile.findOneAndUpdate(
      { user: req.user.userId },
      { $setOnInsert: { user: req.user.userId }, $addToSet: { following: targetUserId } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ),
  ]);

  return res.json({
    followers: targetProfile.followers.length,
    following: currentProfile.following.length,
  });
}

export async function unfollowProfile(req, res) {
  const targetUserId = req.params.userId;

  if (!mongoose.isValidObjectId(targetUserId)) {
    return res.status(400).json({ message: "Invalid profile user ID." });
  }

  if (!(await User.exists({ _id: targetUserId }))) {
    return res.status(404).json({ message: "User not found." });
  }

  const [targetProfile, currentProfile] = await Promise.all([
    Profile.findOneAndUpdate(
      { user: targetUserId },
      { $setOnInsert: { user: targetUserId }, $pull: { followers: req.user.userId } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ),
    Profile.findOneAndUpdate(
      { user: req.user.userId },
      { $setOnInsert: { user: req.user.userId }, $pull: { following: targetUserId } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ),
  ]);

  return res.json({
    followers: targetProfile.followers.length,
    following: currentProfile.following.length,
  });
}
