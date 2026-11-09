import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import {
  followProfile,
  getMyProfile,
  getFollowing,
  getSuggestedUsers,
  searchUsers,
  getProfile,
  unfollowProfile,
  updateMyProfile,
} from "./profileController.js";

const router = Router();

router.get("/me", authenticate, getMyProfile);
router.put("/me", authenticate, updateMyProfile);
router.get("/following", authenticate, getFollowing);
router.get("/suggested-users", authenticate, getSuggestedUsers);
router.get("/search", authenticate, searchUsers);
router.put("/:userId/follow", authenticate, followProfile);
router.delete("/:userId/follow", authenticate, unfollowProfile);
router.get("/:userId", authenticate, getProfile);

export default router;
