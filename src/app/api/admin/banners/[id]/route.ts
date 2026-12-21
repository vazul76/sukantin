import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getBanners, getDb } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!getRequestSession(req)) return unauthorized();
  const { id } = await params;
  const bannerId = Number(id);
  const db = getDb();
  const cur = db.prepare("SELECT * FROM banners WHERE id = ?").get(bannerId) as Record<string, unknown> | undefined;
  if (!cur) return Response.json({ error: "Banner tidak ditemukan." }, { status: 404 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return Response.json({ error: "Data tidak valid." }, { status: 400 });
  const image = b.image !== undefined ? String(b.image).trim() : String(cur.image);
  if (!image) return Response.json({ error: "Gambar banner wajib diupload." }, { status: 400 });
  const canteenId = b.canteen_id !== undefined ? (Number(b.canteen_id) > 0 ? Number(b.canteen_id) : null) : (cur.canteen_id as number | null);
  db.prepare(
    "UPDATE banners SET badge = ?, title = ?, subtitle = ?, image = ?, canteen_id = ?, is_active = ?, sort_order = ? WHERE id = ?"
  ).run(
    b.badge !== undefined ? String(b.badge).trim().slice(0, 40) : String(cur.badge),
    b.title !== undefined ? String(b.title).trim().slice(0, 60) : String(cur.title),
    b.subtitle !== undefined ? String(b.subtitle).trim().slice(0, 120) : String(cur.subtitle),
    image.slice(0, 500),
    canteenId,
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : Number(cur.is_active),
    b.sort_order !== undefined ? Math.floor(Number(b.sort_order) || 0) : Number(cur.sort_order),
    bannerId
  );
  return Response.json({ ok: true, banners: getBanners(false) });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!getRequestSession(req)) return unauthorized();
  const { id } = await params;
  const db = getDb();
  const r = db.prepare("DELETE FROM banners WHERE id = ?").run(Number(id));
  if (!r.changes) return Response.json({ error: "Banner tidak ditemukan." }, { status: 404 });
  return Response.json({ ok: true, banners: getBanners(false) });
}
