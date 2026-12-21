import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { uploadDir } from "@/lib/db";

const TYPES: Record<string, { ext: string; magic: number[] }> = {
  "image/jpeg": { ext: "jpg", magic: [0xff, 0xd8, 0xff] },
  "image/png": { ext: "png", magic: [0x89, 0x50, 0x4e, 0x47] },
  "image/webp": { ext: "webp", magic: [0x52, 0x49, 0x46, 0x46] },
  "image/gif": { ext: "gif", magic: [0x47, 0x49, 0x46] },
};

export async function POST(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Form upload tidak valid." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "File tidak ditemukan." }, { status: 400 });
  if (file.size > 2 * 1024 * 1024) return Response.json({ error: "Ukuran gambar maksimal 2 MB." }, { status: 400 });
  const info = TYPES[file.type];
  if (!info) return Response.json({ error: "Format gambar harus JPG, PNG, WEBP, atau GIF." }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  if (!info.magic.every((b, i) => buf[i] === b)) {
    return Response.json({ error: "Isi file bukan gambar yang valid." }, { status: 400 });
  }
  fs.mkdirSync(uploadDir(), { recursive: true });
  const name = `${Date.now()}-${randomToken(6)}.${info.ext}`;
  fs.writeFileSync(path.join(uploadDir(), name), buf);
  return Response.json({ url: `/api/uploads/${name}`, name, size: buf.length });
}
