import { Router } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { createCommunity, listCommunities, getCommunity, joinCommunity, updateCommunity, setAdmin, removeMember, listMessages, sendMessage, streamCommunity, getAttachment, getTrendingCommunities, deleteCommunity } from "./clubController.js";

const router = Router();
router.get("/trending", getTrendingCommunities);
const communityUser = [authenticate, authorize("student", "teacher", "admin", "public")];
const communityCreator = [authenticate, authorize("student", "teacher")];
router.get("/", ...communityUser, listCommunities);
router.post("/", ...communityCreator, createCommunity);
router.get("/:communityId", ...communityUser, getCommunity);
router.post("/:communityId/join", ...communityUser, joinCommunity);
router.patch("/:communityId", ...communityCreator, updateCommunity);
router.delete("/:communityId", ...communityUser, deleteCommunity);
router.put("/:communityId/admins/:userId", ...communityCreator, setAdmin);
router.delete("/:communityId/members/:userId", ...communityUser, removeMember);
router.get("/:communityId/messages", ...communityUser, listMessages);
router.post("/:communityId/messages", ...communityUser, sendMessage);
router.get("/:communityId/stream", async (req, res, next) => {
  try {
    const claims = jwt.verify(req.query.token || "", process.env.JWT_SECRET);
    const user = await User.findById(claims.userId).select("name email role disabled accountStatus tokenVersion");
    if (!user || user.disabled || (user.accountStatus && user.accountStatus !== "active") || (claims.tokenVersion ?? 0) !== (user.tokenVersion || 0)) return res.status(401).end();
    req.user = { userId: user._id.toString(), name: user.name, email: user.email, role: user.role };
    return next();
  } catch { return res.status(401).end(); }
}, authorize("student", "teacher", "admin", "public"), streamCommunity);
router.get("/:communityId/attachments/:attachmentId", ...communityUser, getAttachment);
export default router;
