import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { UPLOAD_DIR } from "./db";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const CONTENT_TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
type PhotoExt = keyof typeof CONTENT_TYPES;

const NAME_SHAPE = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** Detects the image type from its first bytes instead of trusting the file name. */
export function sniffImage(bytes: Uint8Array): PhotoExt | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b)
  ) {
    return "png";
  }
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

export async function savePhoto(file: File): Promise<{ name: string } | { error: string }> {
  if (file.size > MAX_PHOTO_BYTES) return { error: "Photos must be under 5 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniffImage(bytes);
  if (!ext) return { error: "Use a JPG, PNG or WebP photo." };
  const name = `${randomUUID()}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes);
  return { name };
}

export function photoFile(name: string): { filePath: string; contentType: string } | null {
  const match = NAME_SHAPE.exec(name);
  if (!match) return null;
  const ext = match[1];
  if (ext !== "jpg" && ext !== "png" && ext !== "webp") return null;
  return { filePath: path.join(UPLOAD_DIR, name), contentType: CONTENT_TYPES[ext] };
}
