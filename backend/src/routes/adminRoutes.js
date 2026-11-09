import { Router } from "express";
import { authenticate, requireAdmin } from "../middleware/auth.js";
import { deletePost, listPosts, listUsers, updateUser, listCommunities, deleteManagedCommunity } from "../controllers/adminController.js";

const router = Router();
router.use(authenticate, requireAdmin);
router.get("/users", listUsers);
router.patch("/users/:userId", updateUser);
router.get("/posts", listPosts);
router.delete("/posts/:postId", deletePost);
router.get("/communities", listCommunities);
router.delete("/communities/:communityId", deleteManagedCommunity);
export default router;
