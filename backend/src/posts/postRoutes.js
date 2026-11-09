import { Router } from "express";
import { addEventComment, createEvent, deleteEvent, getEventComments, getEvents, getUpcomingEvents, toggleEventLike, updateEvent } from "./postController.js";
import { authenticate, authenticateOptional } from "../middleware/auth.js";

const router = Router();
router.get("/upcoming", authenticateOptional, getUpcomingEvents);
router.get("/", authenticateOptional, getEvents);
router.post("/", authenticate, createEvent);
router.put("/:eventId", authenticate, updateEvent);
router.delete("/:eventId", authenticate, deleteEvent);
router.post("/:eventId/like", authenticate, toggleEventLike);
router.get("/:eventId/comments", getEventComments);
router.post("/:eventId/comments", authenticate, addEventComment);
export default router;
