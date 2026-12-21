import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getBanners, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  return Response.json({ banners: getBanners(false) });
}

export async function POST(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return Response.json({ error: "Data tidak valid." }, { status: 400 });
  const image = String(b.image || "").trim();
  const title = String(b.title || "").trim();
  if (!image) return Response.json({ error: "Gambar banner wajib diupload." }, { status: 400 });
  if (!title && !String(b.subtitle || "").trim() && !String(b.badge || "").trim()) {
    // full-image banner is allowed
  }
  const db = getDb();
  const max = (db.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM banners").get() as { m: number }).m;
  const canteenId = Number(b.canteen_id) > 0 ? Number(b.canteen_id) : null;
  const r = db
    .prepare(
      "INSERT INTO banners (badge, title, subtitle, image, canteen_id, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      String(b.badge || "").trim().slice(0, 40),
      title.slice(0, 60),
      String(b.subtitle || "").trim().slice(0, 120),
      image.slice(0, 500),
      canteenId,
      b.is_active === false || b.is_active === 0 ? 0 : 1,
      Number.isFinite(Number(b.sort_order)) ? Math.floor(Number(b.sort_order)) : max + 1
    );
  return Response.json({ id: Number(r.lastInsertRowid), banners: getBanners(false) }, { status: 201 });
}
