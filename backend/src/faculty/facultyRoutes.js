import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import { createFacultyMember, deleteFacultyMember, listFacultyMembers, updateFacultyMember } from "./facultyController.js";

const router = Router();
router.get("/", authenticate, authorize("public", "student", "teacher", "admin"), listFacultyMembers);
router.post("/", authenticate, authorize("teacher", "admin"), createFacultyMember);
router.put("/:facultyId", authenticate, authorize("teacher", "admin"), updateFacultyMember);
router.delete("/:facultyId", authenticate, authorize("teacher", "admin"), deleteFacultyMember);

export default router;
