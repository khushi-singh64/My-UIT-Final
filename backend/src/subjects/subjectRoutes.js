import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import { createSubject, listSubjects, getSubject, addMaterials, myUploads, deleteMaterial } from "./subjectController.js";

const router = Router();
router.use(authenticate);
router.get("/my-uploads", authorize("teacher"), myUploads);
router.get("/", listSubjects);
router.post("/", authorize("teacher"), createSubject);
router.get("/:subjectId", getSubject);
router.post("/:subjectId/materials", authorize("teacher"), addMaterials);
router.delete("/:subjectId/materials/:materialId", authorize("teacher"), deleteMaterial);
export default router;
