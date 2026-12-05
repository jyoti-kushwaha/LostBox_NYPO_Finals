import fs from "node:fs/promises";
import { photoFile } from "@/lib/photos";

export async function GET(_request: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const photo = photoFile(name);
  if (!photo) return new Response("Not found", { status: 404 });
  try {
    const bytes = await fs.readFile(photo.filePath);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": photo.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return new Response("Not found", { status: 404 });
    }
    throw error;
  }
}
