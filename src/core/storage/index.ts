import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export function getUploadRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR ?? "./data/uploads");
}

export async function saveUploadedFile(
  file: File,
  subFolder: string
): Promise<{
  fileName: string;
  relativePath: string;
  mimeType: string;
  fileSizeBytes: number;
}> {
  if (file.size === 0) {
    throw new Error("Empty file cannot be uploaded.");
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("File exceeds 15 MB upload limit.");
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(`Unsupported file type: ${file.type}. Allowed: JPG, PNG, WEBP, PDF.`);
  }

  const safeFolder = subFolder.replace(/[^a-zA-Z0-9_-]/g, "");
  const ext = path.extname(file.name).replace(/[^a-zA-Z0-9.]/g, "") || ".bin";
  const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  const relativePath = path.posix.join(safeFolder, uniqueName);
  const fullDir = path.join(/*turbopackIgnore: true*/ getUploadRoot(), safeFolder);
  const fullPath = path.join(/*turbopackIgnore: true*/ getUploadRoot(), relativePath);

  await mkdir(fullDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(fullPath, buffer);

  return {
    fileName: file.name,
    relativePath,
    mimeType: file.type,
    fileSizeBytes: file.size,
  };
}

export async function deleteUploadedFile(relativePath: string): Promise<void> {
  const uploadRoot = getUploadRoot();
  const resolved = path.resolve(/*turbopackIgnore: true*/ uploadRoot, relativePath);
  if (!resolved.startsWith(uploadRoot + path.sep)) {
    throw new Error("Invalid file path.");
  }
  try {
    await unlink(resolved);
  } catch {
    // Ignore if already removed
  }
}
