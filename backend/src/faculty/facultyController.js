import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import FacultyMember, { ACADEMIC_YEARS } from "./FacultyMember.js";

const uploadDir = fileURLToPath(new URL("../../uploads", import.meta.url));
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function matchesImageType(buffer, type) {
  if (type === "image/jpeg") return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (type === "image/png") return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (type === "image/webp") return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return false;
}

async function savePhoto(photo) {
  if (!photo) return "";
  if (typeof photo.data !== "string" || !allowedImageTypes.has(photo.type)) throw new Error("Choose a JPG, PNG, or WebP photo.");
  const match = photo.data.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[1] !== photo.type) throw new Error("The selected photo could not be read.");
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > 5 * 1024 * 1024 || buffer.toString("base64") !== match[2] || !matchesImageType(buffer, photo.type)) throw new Error("Faculty photos must be valid JPG, PNG, or WebP images under 5 MB.");
  const extension = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" }[photo.type];
  const filename = `${randomUUID()}${extension}`;
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, filename), buffer, { flag: "wx" });
  return `/uploads/${filename}`;
}

function memberJson(member, req) {
  const photoUrl = member.photoUrl ? `${req.protocol}://${req.get("host")}${member.photoUrl}` : "";
  const isAdmin = req.user.role?.toLowerCase() === "admin";
  const isCreator = member.createdBy?.toString() === req.user.userId;
  const academicYears = Array.isArray(member.academicYears) ? member.academicYears : [];
  const canManage = isAdmin || (req.user.role?.toLowerCase() === "teacher" && isCreator);
  return { id: member._id.toString(), fullName: member.fullName, teachingArea: member.teachingArea, experienceYears: member.experienceYears, designation: member.designation, photoUrl, academicYears, createdAt: member.createdAt, canEdit: canManage, canDelete: canManage };
}

function validateFacultyPayload(body) {
  const { fullName, teachingArea, experienceYears, designation, academicYears } = body;
  const years = Number(experienceYears);
  if (typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > 120 || typeof teachingArea !== "string" || !teachingArea.trim() || teachingArea.trim().length > 160 || !Number.isInteger(years) || years < 0 || years > 80 || typeof designation !== "string" || !designation.trim() || designation.trim().length > 120) {
    return { error: "Enter a name, teaching area, whole number of experience years (0-80), and designation." };
  }
  if (!Array.isArray(academicYears) || !academicYears.length || academicYears.some((year) => !ACADEMIC_YEARS.includes(year)) || new Set(academicYears).size !== academicYears.length) {
    return { error: "Select one or more valid academic years." };
  }
  return { values: { fullName: fullName.trim(), teachingArea: teachingArea.trim(), experienceYears: years, designation: designation.trim(), academicYears } };
}

const canManageRecord = (member, user) => user.role?.toLowerCase() === "admin" || (user.role?.toLowerCase() === "teacher" && member.createdBy?.toString() === user.userId);

async function removeUnusedPhoto(photoUrl) {
  if (!photoUrl?.startsWith("/uploads/") || await FacultyMember.exists({ photoUrl })) return;
  const photoPath = path.join(uploadDir, path.basename(photoUrl));
  await unlink(photoPath).catch((error) => {
    if (error.code !== "ENOENT") console.warn("Could not remove unused faculty photo:", error.message);
  });
}

export async function listFacultyMembers(req, res) {
  const members = await FacultyMember.find().sort({ fullName: 1, _id: 1 });
  return res.json(members.map((member) => memberJson(member, req)));
}

export async function createFacultyMember(req, res) {
  const { fullName, teachingArea, experienceYears, designation, photo } = req.body;
  const years = Number(experienceYears);
  if (typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > 120 || typeof teachingArea !== "string" || !teachingArea.trim() || teachingArea.trim().length > 160 || !Number.isInteger(years) || years < 0 || years > 80 || typeof designation !== "string" || !designation.trim() || designation.trim().length > 120) {
    return res.status(400).json({ message: "Enter a name, teaching area, whole number of experience years (0–80), and designation." });
  }
  if (!Array.isArray(req.body.academicYears) || !req.body.academicYears.length || req.body.academicYears.some((year) => !ACADEMIC_YEARS.includes(year)) || new Set(req.body.academicYears).size !== req.body.academicYears.length) {
    return res.status(400).json({ message: "Select one or more valid academic years." });
  }
  try {
    const photoUrl = await savePhoto(photo);
    const member = await FacultyMember.create({ fullName: fullName.trim(), teachingArea: teachingArea.trim(), experienceYears: years, designation: designation.trim(), academicYears: req.body.academicYears, photoUrl, createdBy: req.user.userId });
    return res.status(201).json(memberJson(member, req));
  } catch (error) {
    if (error instanceof Error && !error.name?.startsWith("Mongo")) return res.status(400).json({ message: error.message });
    throw error;
  }
}

export async function updateFacultyMember(req, res) {
  const { facultyId } = req.params;
  if (!mongoose.isValidObjectId(facultyId)) return res.status(404).json({ message: "Faculty member not found." });
  const validated = validateFacultyPayload(req.body);
  if (validated.error) return res.status(400).json({ message: validated.error });

  const member = await FacultyMember.findById(facultyId);
  if (!member) return res.status(404).json({ message: "Faculty member not found." });
  if (!canManageRecord(member, req.user)) return res.status(403).json({ message: "You can only edit faculty members you added." });

  const oldPhotoUrl = member.photoUrl;
  try {
    const photoUrl = req.body.photo ? await savePhoto(req.body.photo) : oldPhotoUrl;
    Object.assign(member, validated.values, { photoUrl });
    await member.save();
    if (photoUrl !== oldPhotoUrl) await removeUnusedPhoto(oldPhotoUrl);
    return res.json(memberJson(member, req));
  } catch (error) {
    if (error instanceof Error && !error.name?.startsWith("Mongo")) return res.status(400).json({ message: error.message });
    throw error;
  }
}

export async function deleteFacultyMember(req, res) {
  const { facultyId } = req.params;
  if (!mongoose.isValidObjectId(facultyId)) return res.status(404).json({ message: "Faculty member not found." });

  const isAdmin = req.user.role?.toLowerCase() === "admin";
  const filter = isAdmin ? { _id: facultyId } : { _id: facultyId, createdBy: req.user.userId };
  const member = await FacultyMember.findOneAndDelete(filter);
  if (!member) {
    if (!isAdmin && await FacultyMember.exists({ _id: facultyId })) return res.status(403).json({ message: "You can only delete faculty members you added." });
    return res.status(404).json({ message: "Faculty member not found." });
  }

  await removeUnusedPhoto(member.photoUrl);
  return res.status(204).end();
}
