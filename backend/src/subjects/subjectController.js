import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import Subject from "./Subject.js";
import SubjectMaterial from "./SubjectMaterial.js";
import { uploadsDirectory } from "../config/uploads.js";

const uploadDir = uploadsDirectory;
const publicUrl = (req, fileUrl) => fileUrl ? `${req.protocol}://${req.get("host")}${fileUrl}` : "";
const branches = ["CSE", "AI & ML", "Data Science"];
const semesters = Array.from({ length: 8 }, (_value, index) => `Semester ${index + 1}`);
const categoryTypes = { Notes: new Set(["application/pdf", "text/plain", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]), PYQ: new Set(["application/pdf", "image/jpeg", "image/png"]) };

function writeUpload(file, allowedTypes, maxBytes) {
  if (!file || typeof file.data !== "string" || !allowedTypes.has(file.type)) throw new Error("Choose a supported file format.");
  const match = file.data.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[1] !== file.type) throw new Error("The selected file could not be read.");
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > maxBytes) throw new Error(`File must be smaller than ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  const extension = path.extname(String(file.name || "").replace(/[\\/]/g, "")).slice(0, 12);
  const filename = `${randomUUID()}${extension}`;
  return mkdir(uploadDir, { recursive: true }).then(() => writeFile(path.join(uploadDir, filename), buffer)).then(() => `/uploads/${filename}`);
}

const subjectJson = (subject, req) => ({ id: subject._id.toString(), name: subject.name, code: subject.code, coverUrl: publicUrl(req, subject.coverUrl), description: subject.description, syllabus: subject.syllabus, branches: subject.branches, semester: subject.semester, createdAt: subject.createdAt });
const materialJson = (material, req) => ({ id: material._id.toString(), category: material.category, fileName: material.fileName, fileUrl: publicUrl(req, material.fileUrl), teacherName: material.uploadedBy?.name || "Teacher", uploadedAt: material.createdAt, canDelete: material.uploadedBy?._id?.toString() === req.user.userId });

export async function listSubjects(req, res) {
  const { branch, semester } = req.query;
  if ((branch && !branches.includes(branch)) || (semester && !semesters.includes(semester))) return res.status(400).json({ message: "Choose a valid branch and semester." });
  const filter = {};
  if (branch) filter.branches = branch;
  if (semester) filter.semester = semester;
  const subjects = await Subject.find(filter).sort({ name: 1 });
  return res.json(subjects.map((subject) => subjectJson(subject, req)));
}

export async function createSubject(req, res) {
  const { name, code, description, syllabus, branches: selectedBranches, semester, cover, materials = [] } = req.body;
  if (!name?.trim() || !code?.trim() || !description?.trim() || !syllabus?.trim() || !Array.isArray(selectedBranches) || !selectedBranches.length || selectedBranches.some((item) => !branches.includes(item)) || !semesters.includes(semester)) return res.status(400).json({ message: "Complete all required fields and choose at least one supported branch." });
  if (!Array.isArray(materials) || materials.length > 10 || materials.some((item) => !item || !["Notes", "PYQ"].includes(item.category))) return res.status(400).json({ message: "Add up to 10 valid Notes or PYQ files." });
  try {
    const cleanCode = code.trim().toUpperCase();
    const duplicate = await Subject.findOne({ code: cleanCode, semester });
    if (duplicate) return res.status(409).json({ message: "A subject with this code already exists for the selected semester." });
    const coverUrl = cover ? await writeUpload(cover, new Set(["image/jpeg", "image/png", "image/webp"]), 5 * 1024 * 1024) : "";
    const subject = await Subject.create({ name: name.trim(), code: cleanCode, coverUrl, description: description.trim(), syllabus: syllabus.trim(), branches: [...new Set(selectedBranches)], semester, createdBy: req.user.userId });
    const uploaded = [];
    for (const material of materials) {
      const fileUrl = await writeUpload(material, categoryTypes[material.category], 20 * 1024 * 1024);
      uploaded.push({ subject: subject._id, category: material.category, fileName: String(material.name || "Study material").slice(0, 180), fileUrl, uploadedBy: req.user.userId });
    }
    if (uploaded.length) await SubjectMaterial.insertMany(uploaded);
    return res.status(201).json(subjectJson(subject, req));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "A subject with this code already exists for the selected semester." });
    if (error instanceof Error && !error.name?.startsWith("Mongo")) return res.status(400).json({ message: error.message });
    throw error;
  }
}

export async function getSubject(req, res) {
  if (!mongoose.isValidObjectId(req.params.subjectId)) return res.status(404).json({ message: "Subject not found." });
  const subject = await Subject.findById(req.params.subjectId);
  if (!subject) return res.status(404).json({ message: "Subject not found." });
  const materials = await SubjectMaterial.find({ subject: subject._id }).populate("uploadedBy", "name").sort({ createdAt: -1 });
  return res.json({ ...subjectJson(subject, req), materials: materials.map((material) => materialJson(material, req)) });
}

export async function addMaterials(req, res) {
  if (!mongoose.isValidObjectId(req.params.subjectId)) return res.status(404).json({ message: "Subject not found." });
  const subject = await Subject.findById(req.params.subjectId);
  if (!subject) return res.status(404).json({ message: "Subject not found." });
  const files = req.body.files;
  if (!Array.isArray(files) || !files.length || files.length > 10 || files.some((file) => !file || !categoryTypes[file.category])) return res.status(400).json({ message: "Choose 1 to 10 Notes or PYQ files." });
  const records = [];
  try {
    for (const file of files) records.push({ subject: subject._id, category: file.category, fileName: String(file.name || "Study material").slice(0, 180), fileUrl: await writeUpload(file, categoryTypes[file.category], 20 * 1024 * 1024), uploadedBy: req.user.userId });
    const saved = await SubjectMaterial.insertMany(records);
    await SubjectMaterial.populate(saved, { path: "uploadedBy", select: "name" });
    return res.status(201).json(saved.map((material) => materialJson(material, req)));
  } catch (error) {
    if (error instanceof Error && !error.name?.startsWith("Mongo")) return res.status(400).json({ message: error.message });
    throw error;
  }
}

export async function myUploads(req, res) {
  const [subjects, materials] = await Promise.all([
    Subject.find({ createdBy: req.user.userId }).sort({ createdAt: -1 }),
    SubjectMaterial.find({ uploadedBy: req.user.userId }).populate("subject", "name code semester branches").populate("uploadedBy", "name").sort({ createdAt: -1 }),
  ]);
  return res.json({
    subjects: subjects.map((subject) => subjectJson(subject, req)),
    materials: materials.filter((item) => item.subject).map((item) => ({ ...materialJson(item, req), subject: { id: item.subject._id.toString(), name: item.subject.name, code: item.subject.code, semester: item.subject.semester, branches: item.subject.branches } })),
  });
}

export async function deleteMaterial(req, res) {
  if (!mongoose.isValidObjectId(req.params.subjectId) || !mongoose.isValidObjectId(req.params.materialId)) return res.status(404).json({ message: "File not found." });
  const material = await SubjectMaterial.findOne({ _id: req.params.materialId, subject: req.params.subjectId });
  if (!material) return res.status(404).json({ message: "File not found." });
  if (material.uploadedBy.toString() !== req.user.userId) return res.status(403).json({ message: "You can only delete files you uploaded." });
  await material.deleteOne();
  if (material.fileUrl?.startsWith("/uploads/")) {
    const filePath = path.join(uploadDir, path.basename(material.fileUrl));
    await unlink(filePath).catch((error) => { if (error.code !== "ENOENT") throw error; });
  }
  return res.status(204).end();
}
