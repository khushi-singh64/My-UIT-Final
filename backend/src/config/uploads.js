import path from "node:path";
import { fileURLToPath } from "node:url";

const localUploadsPath = fileURLToPath(new URL("../../uploads", import.meta.url));
export const uploadsDirectory = path.resolve(process.env.UPLOADS_DIR || localUploadsPath);
