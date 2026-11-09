import { Router } from "express";
import { clearThread, deleteThreadForUser, getInbox, getThread, sendMessage } from "../controllers/messageController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
router.get("/", authenticate, getInbox);
router.get("/:userId", authenticate, getThread);
router.delete("/:userId/clear", authenticate, clearThread);
router.delete("/:userId/delete", authenticate, deleteThreadForUser);
router.post("/:userId", authenticate, sendMessage);
export default router;
